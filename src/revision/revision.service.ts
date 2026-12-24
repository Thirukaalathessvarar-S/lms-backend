import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type EntityTarget,
  type FindOptionsWhere,
  IsNull,
  Not,
  Repository,
} from 'typeorm';
import { AssignmentRevision } from '../assignment/entity/assignmentRevision.entity.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { AppEventName } from '../common/event/appEvent.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CourseService } from '../course/course.service.js';
import { CourseRevisionService } from '../course/courseRevision.service.js';
import {
  CourseRevision,
  RevisionStatus,
} from '../course/entity/courseRevision.entity.js';
import type { RevisionItem } from '../course/entity/revisionItem.js';
import { ExamRevision } from '../exam/entity/examRevision.entity.js';
import { LessonRevision } from '../lesson/entity/lessonRevision.entity.js';
import { LessonRevisionService } from '../lesson/lessonRevision.service.js';
import { QuizRevision } from '../quiz/entity/quizRevision.entity.js';
import {
  RevisionItemDto,
  RevisionResponseDto,
} from './dto/revisionResponse.dto.js';
import { RevisionSummaryDto } from './dto/revisionSummary.dto.js';

const SUBMITTABLE_STATUSES = [
  RevisionStatus.Draft,
  RevisionStatus.Rejected,
  RevisionStatus.ChangesRequested,
];

// What the staff of a course does with its open changes
@Injectable()
export class RevisionService {
  constructor(
    @InjectRepository(CourseRevision)
    private readonly revisionRepository: Repository<CourseRevision>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly courseRevisionService: CourseRevisionService,
    private readonly lessonRevisionService: LessonRevisionService,
  ) {}

  async findOpenRevision(
    courseId: string,
    user: LoggedInUser,
  ): Promise<RevisionResponseDto> {
    const course = await this.courseService.findEditableCourseOrFail(
      courseId,
      user,
    );
    const revision = await this.courseRevisionService.findOpenRevision(
      courseId,
      this.revisionRepository.manager,
    );
    if (!revision) {
      throw new NotFoundException('This course has no open changes');
    }

    revision.course = course;

    return this.createResponse(revision);
  }

  async findPendingRevisions(
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<RevisionSummaryDto>> {
    const [revisions, total] = await this.revisionRepository.findAndCount({
      where: {
        status: RevisionStatus.Pending,
        course: { deletedAt: IsNull() },
      },
      relations: { course: true },
      order: { updatedAt: 'ASC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const summaries = revisions.map((revision) =>
      RevisionSummaryDto.fromEntity(revision),
    );

    return new PagedResult(summaries, total, pageQuery.skip);
  }

  async findRevision(
    revisionId: string,
    user: LoggedInUser,
  ): Promise<RevisionResponseDto> {
    const revision = await this.findEditableRevisionOrFail(revisionId, user);

    return this.createResponse(revision);
  }

  async submitRevision(
    revisionId: string,
    user: LoggedInUser,
  ): Promise<RevisionSummaryDto> {
    const revision = await this.findEditableRevisionOrFail(revisionId, user);
    if (!SUBMITTABLE_STATUSES.includes(revision.status)) {
      throw new ConflictException('These changes cannot be submitted now');
    }

    revision.status = RevisionStatus.Pending;
    await this.transactionService.run(async ({ manager, addEvent }) => {
      await this.lessonRevisionService.checkOrders(revision, manager);
      await manager.update(CourseRevision, revision.id, {
        status: revision.status,
      });
      addEvent({
        name: AppEventName.CourseRevisionSubmitted,
        recipients: { includesAdmins: true },
        details: { courseTitle: revision.course.title },
        link: `/revisions/${revision.id}`,
      });
    });

    return RevisionSummaryDto.fromEntity(revision);
  }

  // The database deletes the changed lessons, quizzes, assignments and exams
  // of the revision with it. The live course stays as it is.
  async discardRevision(revisionId: string, user: LoggedInUser): Promise<void> {
    await this.findEditableRevisionOrFail(revisionId, user);

    // Approved changes are history and have to stay
    const removed = await this.revisionRepository.delete({
      id: revisionId,
      status: Not(RevisionStatus.Approved),
    });
    if (!removed.affected) {
      throw new ConflictException('Approved changes cannot be discarded');
    }
  }

  private async findEditableRevisionOrFail(
    revisionId: string,
    user: LoggedInUser,
  ): Promise<CourseRevision> {
    const revision = await this.revisionRepository.findOne({
      where: { id: revisionId },
      relations: { course: true },
    });
    if (!revision?.course) {
      throw new NotFoundException('Revision not found');
    }
    await this.courseService.findEditableCourseOrFail(revision.courseId, user);

    return revision;
  }

  private async createResponse(
    revision: CourseRevision,
  ): Promise<RevisionResponseDto> {
    return RevisionResponseDto.fromRevision(revision, {
      lessons: await this.findItems(LessonRevision, revision.id),
      quizzes: await this.findItems(QuizRevision, revision.id),
      assignments: await this.findItems(AssignmentRevision, revision.id),
      exams: await this.findItems(ExamRevision, revision.id),
    });
  }

  private async findItems<Content extends object>(
    itemEntity: EntityTarget<RevisionItem<Content>>,
    revisionId: string,
  ): Promise<RevisionItemDto<Content>[]> {
    const items = await this.revisionRepository.manager.find(itemEntity, {
      where: { revisionId } as FindOptionsWhere<RevisionItem<Content>>,
    });

    return items.map((item) => RevisionItemDto.fromEntity(item));
  }
}
