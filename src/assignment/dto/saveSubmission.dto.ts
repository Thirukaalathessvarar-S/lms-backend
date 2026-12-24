import * as yup from 'yup';
import { type StoredFile, storedFileSchema } from '../../storage/storedFile.js';

const MAX_FILES = 10;

// Replaces what was saved before
export class SaveSubmissionDto {
  textAnswer: string | null;
  files: StoredFile[];
}

export const saveSubmissionSchema: yup.ObjectSchema<SaveSubmissionDto> = yup
  .object({
    textAnswer: yup.string().trim().max(50_000).nullable().default(null),
    files: yup.array().of(storedFileSchema).max(MAX_FILES).default([]),
  })
  .noUnknown();
