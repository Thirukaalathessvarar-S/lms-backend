import { LessonProgress } from '../entity/lessonProgress.entity.js';

export class ProgressResponseDto {
  lastPositionSeconds: number;
  watchedSeconds: number;
  completedAt: Date | null;

  static fromEntity(lessonProgress: LessonProgress): ProgressResponseDto {
    return {
      lastPositionSeconds: lessonProgress.lastPositionSeconds,
      watchedSeconds: lessonProgress.watchedSeconds,
      completedAt: lessonProgress.completedAt,
    };
  }
}
