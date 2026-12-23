import { Lesson } from '../entity/lesson.entity.js';

export type LessonState = {
  isLocked: boolean;
  isCompleted: boolean;
};

// Also sent for locked lessons, so it must never hold videoUrl or notes
export class LessonOutlineDto {
  id: string;
  title: string;
  order: number;
  durationSeconds: number;
  isFreePreview: boolean;
  isLocked: boolean;
  isCompleted: boolean;

  static fromEntity(lesson: Lesson, state: LessonState): LessonOutlineDto {
    return {
      id: lesson.id,
      title: lesson.title,
      order: lesson.order,
      durationSeconds: lesson.durationSeconds,
      isFreePreview: lesson.isFreePreview,
      isLocked: state.isLocked,
      isCompleted: state.isCompleted,
    };
  }
}
