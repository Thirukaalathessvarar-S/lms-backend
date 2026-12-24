import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { AssignmentRevisionService } from '../assignment/assignmentRevision.service.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { CompletionService } from '../completion/completion.service.js';
import { Course } from '../course/entity/course.entity.js';
import {
  CourseRevision,
  RevisionStatus,
} from '../course/entity/courseRevision.entity.js';
import { ExamRevisionService } from '../exam/examRevision.service.js';
import { LessonRevisionService } from '../lesson/lessonRevision.service.js';
import { QuizRevisionService } from '../quiz/quizRevision.service.js';
import { RevisionSummaryDto } from './dto/revisionSummary.dto.js';

// What an admin decides about the changes of a teacher
@Injectable()
export class RevisionApprovalService {
  constructor(
    private readonly transactionService: TransactionService,
    private readonly lessonRevisionService: LessonRevisionService,
    private readonly quizRevisionService: QuizRevisionService,
    private readonly assignmentRevisionService: AssignmentRevisionService,
    private readonly examRevisionService: ExamRevisionService,
    private readonly completionService: CompletionService,
  ) {}

  // Every change goes live together, or none of them
  async approveRevision(
    revisionId: string,
    adminId: string,
  ): Promise<RevisionSummaryDto> {
    return this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const revision = await this.lockPendingOrFail(revisionId, manager);

      await this.applyCourseChanges(revision, manager);
      await this.lessonRevisionService.checkOrders(revision, manager);
      // Lessons go first, because the others can belong to a new lesson
      await this.lessonRevisionService.applyRevision(revision, transaction);
      await this.quizRevisionService.applyRevision(revision, transaction);
      await this.assignmentRevisionService.applyRevision(revision, transaction);
      await this.examRevisionService.applyRevision(revision, transaction);
      await this.completionService.updateAllStudents(
        revision.courseId,
        transaction,
      );

      revision.status = RevisionStatus.Approved;
      revision.reviewNote = null;
      revision.reviewedById = adminId;

      return this.saveDecision(
        revision,
        AppEventName.CourseRevisionApproved,
        transaction,
      );
    });
  }

  rejectRevision(
    revisionId: string,
    reviewNote: string,
    adminId: string,
  ): Promise<RevisionSummaryDto> {
    return this.transactionService.run(async (transaction) => {
      const revision = await this.lockPendingOrFail(
        revisionId,
        transaction.manager,
      );
      revision.status = RevisionStatus.Rejected;
      revision.reviewNote = reviewNote;
      revision.reviewedById = adminId;

      return this.saveDecision(
        revision,
        AppEventName.CourseRevisionRejected,
        transaction,
      );
    });
  }

  requestChanges(
    revisionId: string,
    reviewNote: string,
    adminId: string,
  ): Promise<RevisionSummaryDto> {
    return this.transactionService.run(async (transaction) => {
      const revision = await this.lockPendingOrFail(
        revisionId,
        transaction.manager,
      );
      revision.status = RevisionStatus.ChangesRequested;
      revision.reviewNote = reviewNote;
      revision.reviewedById = adminId;

      return this.saveDecision(
        revision,
        AppEventName.CourseRevisionChangesRequested,
        transaction,
      );
    });
  }

  // The course is locked first, in the same order as when a teacher edits, so
  // an edit and a decision cannot cross
  private async lockPendingOrFail(
    revisionId: string,
    manager: EntityManager,
  ): Promise<CourseRevision> {
    const found = await manager.findOneBy(CourseRevision, { id: revisionId });
    const course = await manager.findOne(Course, {
      where: { id: found?.courseId ?? revisionId },
      lock: { mode: 'pessimistic_write' },
    });
    const revision = await manager.findOneBy(CourseRevision, {
      id: revisionId,
    });
    if (!revision || !course) {
      throw new NotFoundException('Revision not found');
    }
    if (revision.status !== RevisionStatus.Pending) {
      throw new ConflictException('Only pending changes can be reviewed');
    }

    revision.course = course;

    return revision;
  }

  // The status of the course stays the same: unpublished stays unpublished
  private async applyCourseChanges(
    revision: CourseRevision,
    manager: EntityManager,
  ): Promise<void> {
    const { course } = revision;
    course.title = revision.title ?? course.title;
    course.description = revision.description ?? course.description;
    course.thumbnailUrl = revision.thumbnailUrl ?? course.thumbnailUrl;
    course.category = revision.category ?? course.category;
    course.level = revision.level ?? course.level;
    course.price = revision.price ?? course.price;

    await manager.save(course);
  }

  private async saveDecision(
    revision: CourseRevision,
    eventName: AppEventName,
    { manager, addEvent }: Transaction,
  ): Promise<RevisionSummaryDto> {
    await manager.save(revision);
    addEvent({
      name: eventName,
      recipients: { userIds: [revision.course.teacherId] },
      details: {
        courseTitle: revision.course.title,
        reason: revision.reviewNote ?? undefined,
      },
      link: `/courses/${revision.courseId}`,
    });

    return RevisionSummaryDto.fromEntity(revision);
  }
}
