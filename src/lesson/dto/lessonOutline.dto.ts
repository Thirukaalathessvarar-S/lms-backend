import { Lesson, LessonType } from '../entity/lesson.entity.js';

export type LessonState = {
  isLocked: boolean;
  isCompleted: boolean;
};

// Also sent for locked lessons, so it must never hold links or notes
export class LessonOutlineDto {
  id: string;
  title: string;
  order: number;
  type: LessonType;
  durationSeconds: number | null;
  startsAt: Date | null;
  durationMinutes: number | null;
  cancelledAt: Date | null;
  isFreePreview: boolean;
  isLocked: boolean;
  isCompleted: boolean;

  static fromEntity(lesson: Lesson, state: LessonState): LessonOutlineDto {
    return {
      id: lesson.id,
      title: lesson.title,
      order: lesson.order,
      type: lesson.type,
      durationSeconds: lesson.durationSeconds,
      startsAt: lesson.startsAt,
      durationMinutes: lesson.durationMinutes,
      cancelledAt: lesson.cancelledAt,
      isFreePreview: lesson.isFreePreview,
      isLocked: state.isLocked,
      isCompleted: state.isCompleted,
    };
  }
}
