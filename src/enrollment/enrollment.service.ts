import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { BatchService } from '../batch/batch.service.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { fullName } from '../common/utils/fullName.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CompletionService } from '../completion/completion.service.js';
import { CourseService } from '../course/course.service.js';
import { Course, CourseStatus } from '../course/entity/course.entity.js';
import { User } from '../user/entity/user.entity.js';
import { UserService } from '../user/user.service.js';
import { CourseStudentResponseDto } from './dto/courseStudentResponse.dto.js';
import { EnrollmentResponseDto } from './dto/enrollmentResponse.dto.js';
import {
  Enrollment,
  EnrollmentStatus,
  EnrollmentType,
} from './entity/enrollment.entity.js';

const STATUSES_WITH_ACCESS = [
  EnrollmentStatus.Active,
  EnrollmentStatus.Completed,
];

@Injectable()
export class EnrollmentService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    private readonly courseService: CourseService,
    private readonly transactionService: TransactionService,
    private readonly batchService: BatchService,
    private readonly completionService: CompletionService,
    private readonly userService: UserService,
  ) {}

  async enroll(
    courseId: string,
    user: LoggedInUser,
  ): Promise<EnrollmentResponseDto> {
    await this.userService.checkEmailIsVerified(user.id);
    const course = await this.courseService.findVisibleCourseOrFail(
      courseId,
      user,
    );
    if (course.status !== CourseStatus.Approved) {
      throw new ConflictException('This course is not open for enrollment');
    }
    if (course.price > 0) {
      throw new ConflictException('Paid courses cannot be joined yet');
    }

    const savedEnrollment = await this.transactionService.run(
      async (transaction) => {
        const { manager } = transaction;
        await this.lockCourseOrFail(courseId, manager);
        const enrollment = await this.startEnrollment(
          courseId,
          user.id,
          manager,
        );
        await this.batchService.addNewStudent(courseId, user.id, transaction);
        await this.tellAboutEnrollment(
          AppEventName.EnrollmentCreated,
          { course, studentId: user.id },
          transaction,
        );
        // Lessons may have changed since the student left, and live classes
        // may have ended
        await this.completionService.updateStudents(
          courseId,
          [user.id],
          transaction,
        );

        return manager.findOneByOrFail(Enrollment, { id: enrollment.id });
      },
    );

    return EnrollmentResponseDto.fromEntity(savedEnrollment);
  }

  // Everything the student did stays saved, and comes back when they join again
  async cancelEnrollment(
    enrollmentId: string,
    studentId: string,
  ): Promise<void> {
    await this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const enrollment = await manager.findOne(Enrollment, {
        where: { id: enrollmentId, studentId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!enrollment) {
        throw new NotFoundException('Enrollment not found');
      }
      this.checkCanCancel(enrollment);

      enrollment.status = EnrollmentStatus.Cancelled;
      await manager.save(enrollment);
      const { courseId } = enrollment;
      await this.batchService.removeFromCourse(courseId, studentId, manager);
      const course = await manager.findOneByOrFail(Course, { id: courseId });
      await this.tellAboutEnrollment(
        AppEventName.EnrollmentCancelled,
        { course, studentId },
        transaction,
      );
    });
  }

  async findCourseStudents(
    courseId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<CourseStudentResponseDto>> {
    await this.courseService.findEditableCourseOrFail(courseId, user);
    const [enrollments, total] = await this.enrollmentRepository.findAndCount({
      where: { courseId },
      relations: { student: true },
      order: { enrolledAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const studentResponses = enrollments.map((enrollment) =>
      CourseStudentResponseDto.fromEntity(enrollment),
    );

    return new PagedResult(studentResponses, total, pageQuery.skip);
  }

  async findMyEnrollments(
    studentId: string,
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<EnrollmentResponseDto>> {
    const [enrollments, total] = await this.enrollmentRepository.findAndCount({
      where: { studentId },
      order: { enrolledAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const enrollmentResponses = enrollments.map((enrollment) =>
      EnrollmentResponseDto.fromEntity(enrollment),
    );

    return new PagedResult(enrollmentResponses, total, pageQuery.skip);
  }

  // Finds the enrollment only while it still gives access to the course
  async findCurrentEnrollment(
    studentId: string,
    courseId: string,
  ): Promise<Enrollment | null> {
    const enrollment = await this.enrollmentRepository.findOneBy({
      studentId,
      courseId,
    });
    if (!enrollment || !STATUSES_WITH_ACCESS.includes(enrollment.status)) {
      return null;
    }

    const hasExpired =
      enrollment.expiresAt !== null && enrollment.expiresAt < new Date();

    return hasExpired ? null : enrollment;
  }

  async recordLessonOpened(
    enrollmentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.update(Enrollment, enrollmentId, {
      lastAccessedAt: new Date(),
    });
  }

  // A course is deleted only while nobody has joined it, so the two must wait
  // for each other
  private async lockCourseOrFail(
    courseId: string,
    manager: EntityManager,
  ): Promise<void> {
    const course = await manager.findOne(Course, {
      where: { id: courseId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
  }

  private async startEnrollment(
    courseId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<Enrollment> {
    const enrollment = await manager.findOneBy(Enrollment, {
      courseId,
      studentId,
    });
    if (!enrollment) {
      return manager.save(Enrollment, {
        courseId,
        studentId,
        type: EnrollmentType.Free,
      });
    }
    if (enrollment.status !== EnrollmentStatus.Cancelled) {
      throw new ConflictException('You are already enrolled in this course');
    }

    enrollment.status = EnrollmentStatus.Active;

    return manager.save(enrollment);
  }

  private checkCanCancel(enrollment: Enrollment): void {
    if (enrollment.type !== EnrollmentType.Free) {
      throw new ConflictException('A paid course cannot be cancelled here');
    }
    if (enrollment.status !== EnrollmentStatus.Active) {
      throw new ConflictException('Only an unfinished course can be cancelled');
    }
  }

  private async tellAboutEnrollment(
    name: AppEventName.EnrollmentCreated | AppEventName.EnrollmentCancelled,
    enrollment: { course: Course; studentId: string },
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    const { course, studentId } = enrollment;
    const student = await manager.findOneByOrFail(User, { id: studentId });
    const isNew = name === AppEventName.EnrollmentCreated;

    addEvent({
      name,
      recipients: {
        userIds: isNew ? [course.teacherId, studentId] : [course.teacherId],
      },
      details: { courseTitle: course.title, personName: fullName(student) },
      link: `/courses/${course.id}`,
    });
  }
}
