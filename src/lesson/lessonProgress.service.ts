import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  type FindOptionsWhere,
  In,
  IsNull,
  Not,
  Repository,
} from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { CompletionService } from '../completion/completion.service.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { ProgressResponseDto } from './dto/progressResponse.dto.js';
import { UpdateProgressDto } from './dto/updateProgress.dto.js';
import { LessonType } from './entity/lesson.entity.js';
import { LessonProgress } from './entity/lessonProgress.entity.js';
import {
  type LessonAccess,
  LessonAccessService,
} from './lessonAccess.service.js';
import { addWatchedRange } from './utils/addWatchedRange.js';

const MAX_PLAYBACK_SPEED = 2;
const REQUIRED_POSITION_PERCENT = 90;
const REQUIRED_WATCHED_PERCENT = 50;

@Injectable()
export class LessonProgressService {
  constructor(
    @InjectRepository(LessonProgress)
    private readonly progressRepository: Repository<LessonProgress>,
    private readonly transactionService: TransactionService,
    private readonly completionService: CompletionService,
    private readonly enrollmentService: EnrollmentService,
    private readonly lessonAccessService: LessonAccessService,
  ) {}

  async findCompletedLessonIds(
    studentId: string,
    courseId: string,
  ): Promise<Set<string>> {
    const completedProgress = await this.progressRepository.findBy(
      this.completedIn(courseId, studentId),
    );

    return new Set(completedProgress.map((progress) => progress.lessonId));
  }

  // Returns the student's progress, or null when none is kept for this user
  async recordLessonOpened(
    lessonAccess: LessonAccess,
  ): Promise<LessonProgress | null> {
    const { lesson, enrollment, isUnlocked } = lessonAccess;
    if (!enrollment) {
      return null;
    }

    const { courseId, studentId } = enrollment;

    return this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      await this.enrollmentService.recordLessonOpened(enrollment.id, manager);
      if (isUnlocked && lesson.type === LessonType.Video) {
        await this.startProgress(lesson.id, studentId, manager);
      }
      // Lessons may have been added, and live classes may have ended
      await this.completionService.updateStudents(
        courseId,
        [studentId],
        transaction,
      );

      return manager.findOneBy(LessonProgress, {
        lessonId: lesson.id,
        studentId,
      });
    });
  }

  async updateProgress(
    lessonId: string,
    updateProgressDto: UpdateProgressDto,
    user: LoggedInUser,
  ): Promise<ProgressResponseDto> {
    const { lesson, enrollment, isUnlocked } =
      await this.lessonAccessService.findOpenLessonOrFail(lessonId, user);
    const { durationSeconds } = lesson;
    if (!enrollment || !isUnlocked || durationSeconds === null) {
      throw new ForbiddenException('Progress is not saved for this lesson');
    }

    return this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const lessonProgress = await this.lockProgressOrFail(
        lesson.id,
        user.id,
        manager,
      );
      const wasFinished = lessonProgress.videoFinishedAt !== null;

      this.applyPlayedPart(lessonProgress, durationSeconds, updateProgressDto);
      await manager.save(lessonProgress);
      if (wasFinished || !lessonProgress.videoFinishedAt) {
        return ProgressResponseDto.fromEntity(lessonProgress);
      }

      return this.completeIfReady(lessonProgress, lesson.courseId, transaction);
    });
  }

  // The watched time starts again when an unfinished lesson gets a new video
  async restartUnfinished(
    lessonIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.update(
      LessonProgress,
      {
        lessonId: In(lessonIds),
        completedAt: IsNull(),
        heldCompletedAt: IsNull(),
      },
      {
        videoFinishedAt: null,
        watchedRanges: [],
        watchedSeconds: 0,
        lastPositionSeconds: 0,
      },
    );
  }

  private async completeIfReady(
    lessonProgress: LessonProgress,
    courseId: string,
    transaction: Transaction,
  ): Promise<ProgressResponseDto> {
    await this.completionService.updateStudents(
      courseId,
      [lessonProgress.studentId],
      transaction,
    );
    const savedProgress = await transaction.manager.findOneByOrFail(
      LessonProgress,
      { id: lessonProgress.id },
    );

    return ProgressResponseDto.fromEntity(savedProgress);
  }

  private completedIn(
    courseId: string,
    studentId: string,
  ): FindOptionsWhere<LessonProgress> {
    return {
      studentId,
      completedAt: Not(IsNull()),
      lesson: { courseId, deletedAt: IsNull() },
    };
  }

  private async startProgress(
    lessonId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(LessonProgress)
      .values({ lessonId, studentId, updatedAt: new Date() })
      .orIgnore()
      .execute();
  }

  // The lock stops two updates sent together from both using the same time
  private async lockProgressOrFail(
    lessonId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<LessonProgress> {
    const lessonProgress = await manager.findOne(LessonProgress, {
      where: { lessonId, studentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!lessonProgress) {
      throw new ConflictException('Open the lesson before saving progress');
    }

    return lessonProgress;
  }

  private applyPlayedPart(
    lessonProgress: LessonProgress,
    durationSeconds: number,
    updateProgressDto: UpdateProgressDto,
  ): void {
    const now = new Date();
    const playedRange = {
      fromSeconds: Math.min(updateProgressDto.fromSeconds, durationSeconds),
      toSeconds: Math.min(updateProgressDto.toSeconds, durationSeconds),
    };

    lessonProgress.watchedRanges = addWatchedRange(
      lessonProgress.watchedRanges,
      playedRange,
      this.findMaxNewSeconds(lessonProgress.updatedAt, now),
    );
    lessonProgress.watchedSeconds = lessonProgress.watchedRanges.reduce(
      (total, range) => total + range.toSeconds - range.fromSeconds,
      0,
    );
    lessonProgress.lastPositionSeconds = playedRange.toSeconds;
    lessonProgress.updatedAt = now;
    if (
      !lessonProgress.videoFinishedAt &&
      this.isFinished(lessonProgress, durationSeconds)
    ) {
      lessonProgress.videoFinishedAt = now;
    }
  }

  private findMaxNewSeconds(lastUpdatedAt: Date, now: Date): number {
    const secondsPassed = (now.getTime() - lastUpdatedAt.getTime()) / 1000;

    return Math.max(0, Math.floor(secondsPassed * MAX_PLAYBACK_SPEED));
  }

  private isFinished(
    lessonProgress: LessonProgress,
    durationSeconds: number,
  ): boolean {
    const lastWatchedSecond = lessonProgress.watchedRanges.at(-1)?.toSeconds;
    const furthestPosition = Math.max(
      lessonProgress.lastPositionSeconds,
      lastWatchedSecond ?? 0,
    );
    const positionPercent = (furthestPosition * 100) / durationSeconds;
    const watchedPercent =
      (lessonProgress.watchedSeconds * 100) / durationSeconds;

    return (
      positionPercent >= REQUIRED_POSITION_PERCENT &&
      watchedPercent >= REQUIRED_WATCHED_PERCENT
    );
  }
}
