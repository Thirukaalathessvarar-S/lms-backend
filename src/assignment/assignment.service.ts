import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { pickDefined } from '../common/utils/pickDefined.js';
import { CompletionService } from '../completion/completion.service.js';
import { CourseService } from '../course/course.service.js';
import { CourseRevisionService } from '../course/courseRevision.service.js';
import { Course } from '../course/entity/course.entity.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { LessonProgress } from '../lesson/entity/lessonProgress.entity.js';
import { LessonService } from '../lesson/lesson.service.js';
import { AssignmentChangeService } from './assignmentChange.service.js';
import { AssignmentResponseDto } from './dto/assignmentResponse.dto.js';
import { CreateAssignmentDto } from './dto/createAssignment.dto.js';
import { UpdateAssignmentDto } from './dto/updateAssignment.dto.js';
import { Assignment } from './entity/assignment.entity.js';
import {
  type AssignmentContent,
  AssignmentRevision,
} from './entity/assignmentRevision.entity.js';
import { checkAssignment } from './utils/checkAssignment.js';

const MAX_ASSIGNMENTS_PER_COURSE = 200;

@Injectable()
export class AssignmentService {
  constructor(
    @InjectRepository(Assignment)
    private readonly assignmentRepository: Repository<Assignment>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly courseRevisionService: CourseRevisionService,
    private readonly enrollmentService: EnrollmentService,
    private readonly lessonService: LessonService,
    private readonly completionService: CompletionService,
    private readonly assignmentChangeService: AssignmentChangeService,
  ) {}

  async findCourseAssignments(
    courseId: string,
    user: LoggedInUser,
  ): Promise<AssignmentResponseDto[]> {
    const course = await this.courseService.findVisibleCourseOrFail(
      courseId,
      user,
    );
    const isStaff = isCourseStaff(course, user);
    if (!isStaff) {
      await this.checkIsEnrolled(courseId, user.id);
    }

    const assignments = await this.assignmentRepository.find({
      where: { courseId, ...(isStaff ? {} : { isPublished: true }) },
      relations: { unlockLesson: true },
      order: { dueAt: 'ASC', id: 'ASC' },
      take: MAX_ASSIGNMENTS_PER_COURSE,
    });
    const openAssignments = isStaff
      ? assignments
      : await this.filterUnlocked(assignments, user.id);

    return openAssignments.map((assignment) =>
      AssignmentResponseDto.fromEntity(assignment),
    );
  }

  async findDeletedAssignments(
    courseId: string,
    user: LoggedInUser,
  ): Promise<AssignmentResponseDto[]> {
    await this.courseService.findEditableCourseOrFail(courseId, user);
    const assignments = await this.assignmentRepository.find({
      where: { courseId, deletedAt: Not(IsNull()) },
      order: { deletedAt: 'DESC' },
      take: MAX_ASSIGNMENTS_PER_COURSE,
      withDeleted: true,
    });

    return assignments.map((assignment) =>
      AssignmentResponseDto.fromEntity(assignment),
    );
  }

  async findAssignment(
    assignmentId: string,
    user: LoggedInUser,
  ): Promise<AssignmentResponseDto> {
    const assignment = await this.findAssignmentOrFail(assignmentId);
    if (!isCourseStaff(assignment.course, user)) {
      await this.checkIsOpenFor(assignment, user.id);
    }

    return AssignmentResponseDto.fromEntity(assignment);
  }

  async createAssignment(
    courseId: string,
    createAssignmentDto: CreateAssignmentDto,
    user: LoggedInUser,
  ): Promise<AssignmentResponseDto> {
    const course = await this.courseService.findEditableCourseOrFail(
      courseId,
      user,
    );
    const content: AssignmentContent = this.listFields(createAssignmentDto);
    checkAssignment(content);
    const hasLiveLessons = await this.hasLiveLessons(content, courseId);
    const needsRevision = this.courseRevisionService.needsRevision(
      course,
      user,
    );
    if (needsRevision || !hasLiveLessons) {
      return this.saveInRevision(courseId, null, { live: null, content });
    }

    const assignment = await this.transactionService.run((transaction) =>
      this.assignmentChangeService.addAssignment(
        course,
        { ...content, id: undefined },
        transaction,
      ),
    );

    return AssignmentResponseDto.fromEntity(assignment);
  }

  async updateAssignment(
    assignmentId: string,
    updateAssignmentDto: UpdateAssignmentDto,
    user: LoggedInUser,
  ): Promise<AssignmentResponseDto> {
    const assignment = await this.assignmentRepository.findOneBy({
      id: assignmentId,
    });
    const course = await this.findEditableCourseOrFail(
      assignmentId,
      assignment,
      user,
    );
    const changes = pickDefined(this.listFields(updateAssignmentDto));
    const hasLiveLessons = await this.hasLiveLessons(changes, course.id);
    const needsRevision = this.courseRevisionService.needsRevision(
      course,
      user,
    );
    if (!assignment || needsRevision || !hasLiveLessons) {
      return this.saveInRevision(course.id, assignmentId, {
        live: assignment ? this.listFields(assignment) : null,
        content: changes,
      });
    }

    checkAssignment({ ...this.listFields(assignment), ...changes });
    const savedAssignment = await this.transactionService.run((transaction) =>
      this.assignmentChangeService.updateAssignment(
        assignment,
        changes,
        transaction,
      ),
    );

    return AssignmentResponseDto.fromEntity(savedAssignment);
  }

  async removeAssignment(
    assignmentId: string,
    user: LoggedInUser,
  ): Promise<void> {
    const assignment = await this.assignmentRepository.findOneBy({
      id: assignmentId,
    });
    const course = await this.findEditableCourseOrFail(
      assignmentId,
      assignment,
      user,
    );
    const needsRevision = this.courseRevisionService.needsRevision(
      course,
      user,
    );

    await this.transactionService.run(async (transaction) => {
      if (!assignment || needsRevision) {
        await this.courseRevisionService.removeItem(
          AssignmentRevision,
          { courseId: course.id, itemId: assignmentId },
          transaction,
        );
        return;
      }

      await this.assignmentChangeService.removeAssignment(
        assignmentId,
        transaction.manager,
      );
      await this.completionService.updateAllStudents(course.id, transaction);
    });
  }

  async restoreAssignment(
    assignmentId: string,
    user: LoggedInUser,
  ): Promise<void> {
    const assignment = await this.assignmentRepository.findOne({
      where: { id: assignmentId },
      withDeleted: true,
    });
    if (!assignment?.deletedAt) {
      throw new NotFoundException('Deleted assignment not found');
    }
    const course = await this.courseService.findEditableCourseOrFail(
      assignment.courseId,
      user,
    );

    await this.transactionService.run(async (transaction) => {
      if (this.courseRevisionService.needsRevision(course, user)) {
        await this.courseRevisionService.restoreItem(
          AssignmentRevision,
          { courseId: course.id, itemId: assignmentId },
          transaction,
        );
        return;
      }

      await this.assignmentChangeService.restoreAssignment(
        assignmentId,
        transaction.manager,
      );
      await this.completionService.updateAllStudents(course.id, transaction);
    });
  }

  async findAssignmentOrFail(assignmentId: string): Promise<Assignment> {
    const assignment = await this.assignmentRepository.findOne({
      where: { id: assignmentId },
      relations: { course: true, unlockLesson: true },
    });
    if (!assignment?.course) {
      throw new NotFoundException('Assignment not found');
    }

    return assignment;
  }

  // Needs the unlockLesson relation to be loaded
  async checkIsOpenFor(
    assignment: Assignment,
    studentId: string,
  ): Promise<void> {
    if (!assignment.isPublished) {
      throw new NotFoundException('Assignment not found');
    }
    await this.checkIsEnrolled(assignment.courseId, studentId);

    const openAssignments = await this.filterUnlocked([assignment], studentId);
    if (openAssignments.length === 0) {
      throw new ForbiddenException(
        'Complete the lesson that unlocks this assignment first',
      );
    }
  }

  private async checkIsEnrolled(
    courseId: string,
    studentId: string,
  ): Promise<void> {
    const enrollment = await this.enrollmentService.findCurrentEnrollment(
      studentId,
      courseId,
    );
    if (!enrollment) {
      throw new ForbiddenException('Enroll in this course first');
    }
  }

  // The unlock lesson is empty when it was removed, and then nothing is locked
  private async filterUnlocked(
    assignments: Assignment[],
    studentId: string,
  ): Promise<Assignment[]> {
    const unlockLessonIds = assignments.flatMap(
      (assignment) => assignment.unlockLesson?.id ?? [],
    );
    const completedProgress = await this.assignmentRepository.manager.findBy(
      LessonProgress,
      {
        studentId,
        lessonId: In(unlockLessonIds),
        completedAt: Not(IsNull()),
      },
    );
    const completedIds = completedProgress.map((progress) => progress.lessonId);

    return assignments.filter(
      ({ unlockLesson }) =>
        !unlockLesson || completedIds.includes(unlockLesson.id),
    );
  }

  private findEditableCourseOrFail(
    assignmentId: string,
    assignment: Assignment | null,
    user: LoggedInUser,
  ): Promise<Course> {
    return this.courseService.findEditableCourseOfItemOrFail(
      AssignmentRevision,
      { id: assignmentId, liveCourseId: assignment?.courseId },
      user,
    );
  }

  // Returns the same fields as it is given: all of them, or only the changed
  // ones
  private listFields<Fields extends Partial<AssignmentContent>>(
    fields: Fields,
  ): Pick<Fields, keyof AssignmentContent & keyof Fields> {
    return {
      lessonId: fields.lessonId,
      unlockLessonId: fields.unlockLessonId,
      title: fields.title,
      instructions: fields.instructions,
      dueAt: fields.dueAt,
      cutOffAt: fields.cutOffAt,
      isPublished: fields.isPublished,
      isRequired: fields.isRequired,
      maxMarks: fields.maxMarks,
      passMarks: fields.passMarks,
      allowsText: fields.allowsText,
      allowsFiles: fields.allowsFiles,
      allowedFileTypes: fields.allowedFileTypes,
      maxFileSizeBytes: fields.maxFileSizeBytes,
    } as Pick<Fields, keyof AssignmentContent & keyof Fields>;
  }

  // An assignment that points to a lesson of a revision has to wait with it
  private async hasLiveLessons(
    content: Partial<AssignmentContent>,
    courseId: string,
  ): Promise<boolean> {
    const lessonIds = [content.lessonId, content.unlockLessonId].filter(
      (lessonId) => typeof lessonId === 'string',
    );
    const areLive = await Promise.all(
      lessonIds.map((lessonId) =>
        this.lessonService.isLiveLessonOrFail(
          lessonId,
          courseId,
          this.assignmentRepository.manager,
        ),
      ),
    );

    return areLive.every(Boolean);
  }

  private async saveInRevision(
    courseId: string,
    assignmentId: string | null,
    assignment: {
      live: AssignmentContent | null;
      content: Partial<AssignmentContent>;
    },
  ): Promise<AssignmentResponseDto> {
    return this.transactionService.run(async (transaction: Transaction) => {
      const item = await this.courseRevisionService.saveItem(
        AssignmentRevision,
        { courseId, itemId: assignmentId, changes: assignment.content },
        transaction,
      );
      // A new item has every field, and an existing one has them in `live`
      const content = {
        ...assignment.live,
        ...item.content,
      } as AssignmentContent;
      checkAssignment(content);

      return AssignmentResponseDto.fromContent(
        item.targetId ?? item.id,
        content,
        { id: item.revisionId, courseId },
      );
    });
  }
}
