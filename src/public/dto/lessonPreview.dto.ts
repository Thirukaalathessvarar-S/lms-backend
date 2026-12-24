import { Lesson } from '../../lesson/entity/lesson.entity.js';

export class LessonPreviewDto {
  title: string;
  videoUrl: string | null;
  durationSeconds: number | null;
  notes: string | null;

  static fromEntity(lesson: Lesson): LessonPreviewDto {
    return {
      title: lesson.title,
      videoUrl: lesson.videoUrl,
      durationSeconds: lesson.durationSeconds,
      notes: lesson.notes,
    };
  }
}
