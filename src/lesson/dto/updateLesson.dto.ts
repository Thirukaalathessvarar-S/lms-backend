import * as yup from 'yup';
import { lessonFields } from './lessonFields.js';

export class UpdateLessonDto {
  title?: string;
  order?: number;
  videoUrl?: string;
  durationSeconds?: number;
  notes?: string;
  isFreePreview?: boolean;
}

export const updateLessonSchema: yup.ObjectSchema<UpdateLessonDto> = yup
  .object({ ...lessonFields, videoUrl: lessonFields.videoUrl.min(1) })
  .noUnknown();
