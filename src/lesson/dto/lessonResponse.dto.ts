import { Lesson } from '../entity/lesson.entity.js';
import { LessonProgress } from '../entity/lessonProgress.entity.js';
import { ProgressResponseDto } from './progressResponse.dto.js';

export class LessonResponseDto {
  id: string;
  courseId: string;
  title: string;
  order: number;
  videoUrl: string;
  durationSeconds: number;
  notes: string | null;
  isFreePreview: boolean;
  progress: ProgressResponseDto | null;

  static fromEntity(
    lesson: Lesson,
    lessonProgress: LessonProgress | null,
  ): LessonResponseDto {
    return {
      id: lesson.id,
      courseId: lesson.courseId,
      title: lesson.title,
      order: lesson.order,
      videoUrl: lesson.videoUrl,
      durationSeconds: lesson.durationSeconds,
      notes: lesson.notes,
      isFreePreview: lesson.isFreePreview,
      progress: lessonProgress
        ? ProgressResponseDto.fromEntity(lessonProgress)
        : null,
    };
  }
}
