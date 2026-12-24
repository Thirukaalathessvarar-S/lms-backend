import { Lesson, LessonType } from '../../lesson/entity/lesson.entity.js';

// Also sent for locked lessons, so it must never hold links or notes
export class PublicLessonDto {
  id: string;
  title: string;
  order: number;
  type: LessonType;
  durationSeconds: number | null;
  isFreePreview: boolean;

  static fromEntity(lesson: Lesson): PublicLessonDto {
    return {
      id: lesson.id,
      title: lesson.title,
      order: lesson.order,
      type: lesson.type,
      durationSeconds: lesson.durationSeconds,
      isFreePreview: lesson.isFreePreview,
    };
  }
}
