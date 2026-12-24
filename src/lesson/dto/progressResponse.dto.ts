import { LessonProgress } from '../entity/lessonProgress.entity.js';

export class ProgressResponseDto {
  lastPositionSeconds: number;
  watchedSeconds: number;
  // The video part is done. A required quiz can still be open.
  isVideoFinished: boolean;
  completedAt: Date | null;

  static fromEntity(lessonProgress: LessonProgress): ProgressResponseDto {
    return {
      lastPositionSeconds: lessonProgress.lastPositionSeconds,
      watchedSeconds: lessonProgress.watchedSeconds,
      isVideoFinished: lessonProgress.videoFinishedAt !== null,
      completedAt: lessonProgress.completedAt,
    };
  }
}
