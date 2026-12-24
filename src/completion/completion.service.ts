import { Injectable } from '@nestjs/common';
import { type EntityManager, In } from 'typeorm';
import { Assignment } from '../assignment/entity/assignment.entity.js';
import { CertificateService } from '../certificate/certificate.service.js';
import { AppEventName } from '../common/event/appEvent.js';
import type { Transaction } from '../common/transaction/transaction.service.js';
import { Course } from '../course/entity/course.entity.js';
import {
  Enrollment,
  EnrollmentStatus,
} from '../enrollment/entity/enrollment.entity.js';
import { Exam } from '../exam/entity/exam.entity.js';
import { LessonProgress } from '../lesson/entity/lessonProgress.entity.js';
import { CompletionQueryService } from './completionQuery.service.js';

type CourseRequirements = {
  totalLessons: number;
  requiredAssignments: number;
  mandatoryExams: number;
};

type StudentResults = {
  completedLessons: Map<string, number>;
  passedAssignments: Map<string, number>;
  passedExams: Map<string, number>;
  blockedStudentIds: Set<string>;
};

export type PenaltyEffect = {
  courseId: string;
  studentId: string;
  // Set when the penalty was on a quiz of this lesson
  lessonId?: string;
  reason: string;
};

// The only place that decides when a lesson and a course are completed.
// Call it after anything that can complete them has changed.
@Injectable()
export class CompletionService {
  constructor(
    private readonly certificateService: CertificateService,
    private readonly completionQueryService: CompletionQueryService,
  ) {}

  async updateAllStudents(
    courseId: string,
    transaction: Transaction,
  ): Promise<void> {
    const enrollments = await transaction.manager.find(Enrollment, {
      select: { studentId: true, id: true },
      where: { courseId },
    });

    await this.updateStudents(
      courseId,
      enrollments.map((enrollment) => enrollment.studentId),
      transaction,
    );
  }

  async updateStudents(
    courseId: string,
    studentIds: string[],
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const enrollments = await this.lockEnrollments(
      courseId,
      studentIds,
      manager,
    );
    if (enrollments.length === 0) {
      return;
    }

    const enrolledIds = enrollments.map((enrollment) => enrollment.studentId);
    await this.completionQueryService.completeLessons(
      courseId,
      enrolledIds,
      manager,
    );
    const requirements = await this.findRequirements(courseId, manager);
    const results = await this.findResults(courseId, enrolledIds, manager);
    await this.updateEnrollments(
      enrollments,
      requirements,
      results,
      transaction,
    );
  }

  // Takes the completion away after a penalty, and remembers it so that
  // `updateStudents` can give it back
  async holdCompletion(
    effect: PenaltyEffect,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const { courseId, studentId } = effect;
    const [enrollment] = await this.lockEnrollments(
      courseId,
      [studentId],
      manager,
    );
    if (effect.lessonId) {
      await this.holdLesson(effect.lessonId, studentId, manager);
    }
    if (enrollment?.status !== EnrollmentStatus.Completed) {
      return;
    }

    enrollment.status = EnrollmentStatus.Active;
    enrollment.heldCompletedAt = enrollment.completedAt;
    enrollment.completedAt = null;
    await manager.save(enrollment);
    await this.certificateService.revokeForPenalty(
      enrollment.id,
      effect.reason,
      transaction,
    );
  }

  // Locked in a fixed order, so two updates of the same course cannot block
  // each other forever
  private lockEnrollments(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<Enrollment[]> {
    return manager.find(Enrollment, {
      where: {
        courseId,
        studentId: In(studentIds),
        status: In([EnrollmentStatus.Active, EnrollmentStatus.Completed]),
      },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private async findRequirements(
    courseId: string,
    manager: EntityManager,
  ): Promise<CourseRequirements> {
    const totalLessons = await this.completionQueryService.countLessons(
      courseId,
      manager,
    );
    const requiredAssignments = await manager.countBy(Assignment, {
      courseId,
      isPublished: true,
      isRequired: true,
    });
    const mandatoryExams = await manager.countBy(Exam, {
      courseId,
      isPublished: true,
      isMandatory: true,
    });

    return { totalLessons, requiredAssignments, mandatoryExams };
  }

  private async findResults(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<StudentResults> {
    const queries = this.completionQueryService;

    return {
      completedLessons: await queries.countCompletedLessons(
        courseId,
        studentIds,
        manager,
      ),
      passedAssignments: await queries.countPassedAssignments(
        courseId,
        studentIds,
        manager,
      ),
      passedExams: await queries.countPassedExams(
        courseId,
        studentIds,
        manager,
      ),
      blockedStudentIds: await queries.findBlockedStudentIds(
        courseId,
        studentIds,
        manager,
      ),
    };
  }

  private async updateEnrollments(
    enrollments: Enrollment[],
    requirements: CourseRequirements,
    results: StudentResults,
    transaction: Transaction,
  ): Promise<void> {
    const readyForExams: Enrollment[] = [];
    const newlyCompleted: Enrollment[] = [];

    for (const enrollment of enrollments) {
      const wasCompleted = enrollment.status === EnrollmentStatus.Completed;
      const isReady = this.isReadyForExams(enrollment, requirements, results);
      if (wasCompleted || isReady) {
        readyForExams.push(enrollment);
      }
      if (wasCompleted) {
        continue;
      }

      this.setProgress(enrollment, requirements, results);
      const canComplete =
        enrollment.heldCompletedAt === null
          ? isReady && this.hasPassedExams(enrollment, requirements, results)
          : !results.blockedStudentIds.has(enrollment.studentId);
      if (canComplete) {
        this.completeEnrollment(enrollment);
        newlyCompleted.push(enrollment);
      }
    }

    await transaction.manager.save(enrollments);
    await this.unlockExams(readyForExams, transaction);
    await this.finishCourses(newlyCompleted, transaction);
  }

  private isReadyForExams(
    enrollment: Enrollment,
    requirements: CourseRequirements,
    results: StudentResults,
  ): boolean {
    const { studentId } = enrollment;
    const completedLessons = results.completedLessons.get(studentId) ?? 0;
    const passedAssignments = results.passedAssignments.get(studentId) ?? 0;

    return (
      requirements.totalLessons > 0 &&
      completedLessons >= requirements.totalLessons &&
      passedAssignments >= requirements.requiredAssignments
    );
  }

  private hasPassedExams(
    enrollment: Enrollment,
    requirements: CourseRequirements,
    results: StudentResults,
  ): boolean {
    const passedExams = results.passedExams.get(enrollment.studentId) ?? 0;

    return passedExams >= requirements.mandatoryExams;
  }

  private setProgress(
    enrollment: Enrollment,
    requirements: CourseRequirements,
    results: StudentResults,
  ): void {
    const completedLessons =
      results.completedLessons.get(enrollment.studentId) ?? 0;
    const totalLessons = Math.max(requirements.totalLessons, 1);

    enrollment.progressPercent = Math.floor(
      (completedLessons * 100) / totalLessons,
    );
  }

  private completeEnrollment(enrollment: Enrollment): void {
    enrollment.status = EnrollmentStatus.Completed;
    enrollment.progressPercent = 100;
    enrollment.completedAt = enrollment.heldCompletedAt ?? new Date();
    enrollment.heldCompletedAt = null;
  }

  private async unlockExams(
    enrollments: Enrollment[],
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    if (enrollments.length === 0) {
      return;
    }

    const unlockedExams = await this.completionQueryService.unlockExams(
      enrollments[0].courseId,
      enrollments.map((enrollment) => enrollment.studentId),
      manager,
    );
    for (const { examId, studentId, title } of unlockedExams) {
      addEvent({
        name: AppEventName.ExamUnlocked,
        recipients: { userIds: [studentId] },
        details: { itemTitle: title },
        link: `/exams/${examId}`,
      });
    }
  }

  private async finishCourses(
    enrollments: Enrollment[],
    transaction: Transaction,
  ): Promise<void> {
    if (enrollments.length === 0) {
      return;
    }

    const { courseId } = enrollments[0];
    const course = await transaction.manager.findOneByOrFail(Course, {
      id: courseId,
    });
    transaction.addEvent({
      name: AppEventName.CourseCompleted,
      recipients: {
        userIds: enrollments.map((enrollment) => enrollment.studentId),
      },
      details: { courseTitle: course.title },
      link: `/courses/${courseId}`,
    });
    await this.certificateService.issueCertificates(
      enrollments.map((enrollment) => enrollment.id),
      transaction,
    );
  }

  private async holdLesson(
    lessonId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<void> {
    const lessonProgress = await manager.findOneBy(LessonProgress, {
      lessonId,
      studentId,
    });
    if (!lessonProgress?.completedAt) {
      return;
    }

    lessonProgress.heldCompletedAt = lessonProgress.completedAt;
    lessonProgress.completedAt = null;
    await manager.save(lessonProgress);
  }
}
