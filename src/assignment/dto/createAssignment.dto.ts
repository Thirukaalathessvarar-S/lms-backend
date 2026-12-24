import * as yup from 'yup';
import {
  FileType,
  HANDED_IN_FILE_TYPES,
  MAX_FILE_SIZE_BYTES,
} from '../../storage/storedFile.js';
import { assignmentFields } from './assignmentFields.js';

export class CreateAssignmentDto {
  lessonId: string | null;
  // This lesson has to be completed before the assignment opens
  unlockLessonId: string | null;
  title: string;
  instructions: string;
  dueAt: Date;
  cutOffAt: Date | null;
  isPublished: boolean;
  isRequired: boolean;
  maxMarks: number;
  passMarks: number;
  allowsText: boolean;
  allowsFiles: boolean;
  allowedFileTypes: FileType[];
  maxFileSizeBytes: number;
}

export const createAssignmentSchema: yup.ObjectSchema<CreateAssignmentDto> = yup
  .object({
    lessonId: assignmentFields.lessonId.default(null),
    unlockLessonId: assignmentFields.unlockLessonId.default(null),
    title: assignmentFields.title.required(),
    instructions: assignmentFields.instructions.required(),
    dueAt: assignmentFields.dueAt.required(),
    cutOffAt: assignmentFields.cutOffAt.default(null),
    isPublished: assignmentFields.isPublished.default(false),
    isRequired: assignmentFields.isRequired.default(false),
    maxMarks: assignmentFields.maxMarks.required(),
    passMarks: assignmentFields.passMarks.required(),
    allowsText: assignmentFields.allowsText.default(true),
    allowsFiles: assignmentFields.allowsFiles.default(false),
    allowedFileTypes:
      assignmentFields.allowedFileTypes.default(HANDED_IN_FILE_TYPES),
    maxFileSizeBytes:
      assignmentFields.maxFileSizeBytes.default(MAX_FILE_SIZE_BYTES),
  })
  .noUnknown();
