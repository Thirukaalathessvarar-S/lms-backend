import * as yup from 'yup';
import { lessonFields } from './lessonFields.js';

export class CreateLessonDto {
  title: string;
  order: number;
  videoUrl: string;
  durationSeconds: number;
  notes?: string;
  isFreePreview?: boolean;
}

export const createLessonSchema: yup.ObjectSchema<CreateLessonDto> = yup
  .object({
    title: lessonFields.title.required(),
    order: lessonFields.order.required(),
    videoUrl: lessonFields.videoUrl.required(),
    durationSeconds: lessonFields.durationSeconds.required(),
    notes: lessonFields.notes,
    isFreePreview: lessonFields.isFreePreview,
  })
  .noUnknown();
