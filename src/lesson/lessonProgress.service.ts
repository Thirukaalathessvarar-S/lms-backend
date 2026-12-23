import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  type FindOptionsWhere,
  IsNull,
  Not,
  Repository,
} from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { ProgressResponseDto } from './dto/progressResponse.dto.js';
import { UpdateProgressDto } from './dto/updateProgress.dto.js';
import { Lesson } from './entity/lesson.entity.js';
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
    private readonly dataSource: DataSource,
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
  recordLessonOpened(
    lessonAccess: LessonAccess,
  ): Promise<LessonProgress | null> {
    const { lesson, enrollment, isUnlocked } = lessonAccess;

    return this.dataSource.transaction(async (manager) => {
      if (!enrollment) {
        return null;
      }

      await this.enrollmentService.recordLessonOpened(enrollment.id, manager);
      // Lessons may have been added or removed since the last visit
      await this.updateCourseProgress(enrollment, manager);
      if (!isUnlocked) {
        return null;
      }

      return this.startProgress(lesson.id, enrollment.studentId, manager);
    });
  }

  async updateProgress(
    lessonId: string,
    updateProgressDto: UpdateProgressDto,
    user: LoggedInUser,
  ): Promise<ProgressResponseDto> {
    const { lesson, enrollment, isUnlocked } =
      await this.lessonAccessService.findOpenLessonOrFail(lessonId, user);
    if (!enrollment || !isUnlocked) {
      throw new ForbiddenException('Progress is not saved for this lesson');
    }

    return this.dataSource.transaction(async (manager) => {
      const lessonProgress = await this.lockProgressOrFail(
        lesson.id,
        user.id,
        manager,
      );
      const wasCompleted = lessonProgress.completedAt !== null;

      this.applyPlayedPart(lessonProgress, lesson, updateProgressDto);
      await manager.save(lessonProgress);
      if (!wasCompleted && lessonProgress.completedAt) {
        await this.updateCourseProgress(enrollment, manager);
      }

      return ProgressResponseDto.fromEntity(lessonProgress);
    });
  }

  private async updateCourseProgress(
    enrollment: Enrollment,
    manager: EntityManager,
  ): Promise<void> {
    const { courseId, studentId } = enrollment;
    const totalLessons = await manager.countBy(Lesson, { courseId });
    const completedLessons = await manager.countBy(
      LessonProgress,
      this.completedIn(courseId, studentId),
    );

    await this.enrollmentService.updateProgress(
      enrollment,
      { completedLessons, totalLessons },
      manager,
    );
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
  ): Promise<LessonProgress> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(LessonProgress)
      .values({ lessonId, studentId, updatedAt: new Date() })
      .orIgnore()
      .execute();

    return manager.findOneByOrFail(LessonProgress, { lessonId, studentId });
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
    lesson: Lesson,
    updateProgressDto: UpdateProgressDto,
  ): void {
    const now = new Date();
    const playedRange = {
      fromSeconds: Math.min(
        updateProgressDto.fromSeconds,
        lesson.durationSeconds,
      ),
      toSeconds: Math.min(updateProgressDto.toSeconds, lesson.durationSeconds),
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
      !lessonProgress.completedAt &&
      this.isFinished(lessonProgress, lesson)
    ) {
      lessonProgress.completedAt = now;
    }
  }

  private findMaxNewSeconds(lastUpdatedAt: Date, now: Date): number {
    const secondsPassed = (now.getTime() - lastUpdatedAt.getTime()) / 1000;

    return Math.max(0, Math.floor(secondsPassed * MAX_PLAYBACK_SPEED));
  }

  private isFinished(lessonProgress: LessonProgress, lesson: Lesson): boolean {
    const lastWatchedSecond = lessonProgress.watchedRanges.at(-1)?.toSeconds;
    const furthestPosition = Math.max(
      lessonProgress.lastPositionSeconds,
      lastWatchedSecond ?? 0,
    );
    const positionPercent = (furthestPosition * 100) / lesson.durationSeconds;
    const watchedPercent =
      (lessonProgress.watchedSeconds * 100) / lesson.durationSeconds;

    return (
      positionPercent >= REQUIRED_POSITION_PERCENT &&
      watchedPercent >= REQUIRED_WATCHED_PERCENT
    );
  }
}
