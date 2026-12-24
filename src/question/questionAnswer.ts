import { BadRequestException } from '@nestjs/common';
import * as yup from 'yup';
import { type StoredFile, storedFileSchema } from '../storage/storedFile.js';
import { QuestionType } from './questionType.js';

const MAX_ITEMS = 50;
const MAX_FILES = 5;

export type OptionAnswer = { optionIds: string[] };
export type FillBlankAnswer = { blanks: string[] };
// The right side picked for each left side, in the order of the left sides
export type MatchingAnswer = { matches: string[] };
export type OrderingAnswer = { items: string[] };
export type HotspotAnswer = { xPercent: number; yPercent: number };
export type CodeAnswer = { code: string; passedTests: boolean[] };
export type EssayAnswer = { text: string };
export type FileUploadAnswer = { files: StoredFile[] };

export type QuestionAnswer =
  | OptionAnswer
  | FillBlankAnswer
  | MatchingAnswer
  | OrderingAnswer
  | HotspotAnswer
  | CodeAnswer
  | EssayAnswer
  | FileUploadAnswer;

const textList = yup
  .array()
  .of(yup.string().ensure().max(1000))
  .required()
  .max(MAX_ITEMS);
const percent = yup.number().required().min(0).max(100);
const optionAnswer = yup
  .object({
    optionIds: yup
      .array()
      .of(yup.string().required().uuid())
      .required()
      .max(MAX_ITEMS),
  })
  .noUnknown();

const ANSWER_SCHEMAS: Record<QuestionType, yup.Schema<QuestionAnswer>> = {
  [QuestionType.Single]: optionAnswer,
  [QuestionType.Multiple]: optionAnswer,
  [QuestionType.TrueFalse]: optionAnswer,
  [QuestionType.FillBlank]: yup.object({ blanks: textList }).noUnknown(),
  [QuestionType.Matching]: yup.object({ matches: textList }).noUnknown(),
  [QuestionType.Ordering]: yup.object({ items: textList }).noUnknown(),
  [QuestionType.Hotspot]: yup
    .object({ xPercent: percent, yPercent: percent })
    .noUnknown(),
  [QuestionType.Code]: yup
    .object({
      code: yup.string().ensure().max(50_000),
      passedTests: yup
        .array()
        .of(yup.boolean().required())
        .required()
        .max(MAX_ITEMS),
    })
    .noUnknown(),
  [QuestionType.Essay]: yup
    .object({ text: yup.string().ensure().max(50_000) })
    .noUnknown(),
  [QuestionType.FileUpload]: yup
    .object({
      files: yup.array().of(storedFileSchema).required().max(MAX_FILES),
    })
    .noUnknown(),
};

export function parseAnswer(
  type: QuestionType,
  answer: unknown,
): QuestionAnswer | null {
  if (answer === null || answer === undefined) {
    return null;
  }

  try {
    return ANSWER_SCHEMAS[type].validateSync(answer);
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      throw new BadRequestException(error.errors);
    }
    throw error;
  }
}
