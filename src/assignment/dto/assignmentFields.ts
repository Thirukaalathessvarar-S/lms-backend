import * as yup from 'yup';
import {
  FileType,
  HANDED_IN_FILE_TYPES,
  MAX_FILE_SIZE_BYTES,
} from '../../storage/storedFile.js';

const MAX_MARKS = 1000;

export const assignmentFields = {
  lessonId: yup.string().uuid('Invalid id').nullable(),
  unlockLessonId: yup.string().uuid('Invalid id').nullable(),
  title: yup.string().trim().min(1).max(120),
  instructions: yup.string().trim().min(1).max(50_000),
  dueAt: yup.date(),
  cutOffAt: yup.date().nullable(),
  isPublished: yup.boolean(),
  isRequired: yup.boolean(),
  maxMarks: yup.number().integer().min(1).max(MAX_MARKS),
  passMarks: yup.number().integer().min(0).max(MAX_MARKS),
  allowsText: yup.boolean(),
  allowsFiles: yup.boolean(),
  allowedFileTypes: yup
    .array()
    .of(yup.string<FileType>().required().oneOf(HANDED_IN_FILE_TYPES)),
  maxFileSizeBytes: yup.number().integer().min(1).max(MAX_FILE_SIZE_BYTES),
};
