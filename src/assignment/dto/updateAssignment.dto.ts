import * as yup from 'yup';
import type { FileType } from '../../storage/storedFile.js';
import { assignmentFields } from './assignmentFields.js';

export class UpdateAssignmentDto {
  lessonId?: string | null;
  unlockLessonId?: string | null;
  title?: string;
  instructions?: string;
  dueAt?: Date;
  cutOffAt?: Date | null;
  isPublished?: boolean;
  isRequired?: boolean;
  maxMarks?: number;
  passMarks?: number;
  allowsText?: boolean;
  allowsFiles?: boolean;
  allowedFileTypes?: FileType[];
  maxFileSizeBytes?: number;
}

export const updateAssignmentSchema: yup.ObjectSchema<UpdateAssignmentDto> = yup
  .object({
    ...assignmentFields,
    allowedFileTypes: assignmentFields.allowedFileTypes.default(undefined),
  })
  .noUnknown();
