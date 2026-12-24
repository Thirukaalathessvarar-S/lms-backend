import * as yup from 'yup';
import { SampleDatabase } from '../dataset/sampleDatabases.js';
import {
  FileType,
  HANDED_IN_FILE_TYPES,
  MAX_FILE_SIZE_BYTES,
  type StoredFile,
  storedFileSchema,
} from '../storage/storedFile.js';
import { CodeLanguage, QuestionType } from './questionType.js';

const MAX_TEXT = 1000;
const MAX_CODE = 20_000;
const MAX_ITEMS = 50;
const MAX_ROWS = 1000;

export type FillBlankSettings = { blanks: string[][] };
export type MatchingSettings = { pairs: { left: string; right: string }[] };
export type OrderingSettings = { items: string[] };
export type HotspotSettings = {
  image: StoredFile;
  // All four are percentages of the image size
  area: {
    leftPercent: number;
    topPercent: number;
    widthPercent: number;
    heightPercent: number;
  };
};
export type CodeTestCase = {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
};
export type ProgramSettings = {
  language: CodeLanguage.Python | CodeLanguage.JavaScript;
  starterCode: string;
  referenceSolution: string;
  testCases: CodeTestCase[];
};
export type SqlCell = string | number | boolean | null;
export type SqlSettings = {
  language: CodeLanguage.Sql;
  starterCode: string;
  // Exactly one of these two
  sampleDatabase?: SampleDatabase;
  csvFile?: StoredFile;
  correctQuery: string;
  expectedRows: SqlCell[][];
  isOrderImportant: boolean;
};
export type CodeSettings = ProgramSettings | SqlSettings;
export type FileUploadSettings = {
  allowedFileTypes: FileType[];
  maxFileSizeBytes: number;
};
export type NoSettings = Record<string, never>;

export type QuestionSettings =
  | FillBlankSettings
  | MatchingSettings
  | OrderingSettings
  | HotspotSettings
  | CodeSettings
  | FileUploadSettings
  | NoSettings;

const text = yup.string().trim().required().max(MAX_TEXT);
const code = yup.string().ensure().max(MAX_CODE);
const percent = yup.number().required().min(0).max(100);
const noSettings = yup.object({}).default({}).noUnknown();

const programSettings = yup
  .object({
    language: yup
      .string()
      .required()
      .oneOf([CodeLanguage.Python, CodeLanguage.JavaScript]),
    starterCode: code,
    referenceSolution: yup.string().required().max(MAX_CODE),
    testCases: yup
      .array()
      .of(
        yup
          .object({
            input: yup.string().ensure().max(MAX_CODE),
            expectedOutput: yup.string().ensure().max(MAX_CODE),
            isHidden: yup.boolean().default(false),
          })
          .noUnknown(),
      )
      .required()
      .min(1)
      .max(MAX_ITEMS),
  })
  .noUnknown();

const sqlSettings = yup
  .object({
    language: yup.string().required().oneOf([CodeLanguage.Sql]),
    starterCode: code,
    sampleDatabase: yup
      .string<SampleDatabase>()
      .oneOf(Object.values(SampleDatabase)),
    csvFile: storedFileSchema.optional().default(undefined),
    correctQuery: yup.string().trim().required().max(MAX_CODE),
    expectedRows: yup
      .array()
      .of(yup.array().of(yup.mixed().nullable()).required())
      .required()
      .max(MAX_ROWS),
    isOrderImportant: yup.boolean().default(false),
  })
  .noUnknown()
  .test(
    'one-dataset',
    'choose either a sample database or a CSV file',
    (settings) =>
      Boolean(settings.sampleDatabase) !== Boolean(settings.csvFile),
  );

const codeSettings = yup.lazy((settings: unknown) => {
  const isSql =
    typeof settings === 'object' &&
    settings !== null &&
    'language' in settings &&
    settings.language === CodeLanguage.Sql;

  return isSql ? sqlSettings : programSettings;
});

export const SETTINGS_SCHEMAS = {
  [QuestionType.Single]: noSettings,
  [QuestionType.Multiple]: noSettings,
  [QuestionType.TrueFalse]: noSettings,
  [QuestionType.Essay]: noSettings,
  [QuestionType.FillBlank]: yup
    .object({
      blanks: yup
        .array()
        .of(yup.array().of(text).required().min(1).max(MAX_ITEMS))
        .required()
        .min(1)
        .max(MAX_ITEMS),
    })
    .noUnknown(),
  [QuestionType.Matching]: yup
    .object({
      pairs: yup
        .array()
        .of(yup.object({ left: text, right: text }).noUnknown())
        .required()
        .min(2)
        .max(MAX_ITEMS),
    })
    .noUnknown(),
  [QuestionType.Ordering]: yup
    .object({
      items: yup.array().of(text).required().min(3).max(MAX_ITEMS),
    })
    .noUnknown(),
  [QuestionType.Hotspot]: yup
    .object({
      image: storedFileSchema.required(),
      area: yup
        .object({
          leftPercent: percent,
          topPercent: percent,
          widthPercent: percent.moreThan(0),
          heightPercent: percent.moreThan(0),
        })
        .required()
        .noUnknown(),
    })
    .noUnknown(),
  [QuestionType.Code]: codeSettings,
  [QuestionType.FileUpload]: yup
    .object({
      allowedFileTypes: yup
        .array()
        .of(yup.string<FileType>().required().oneOf(HANDED_IN_FILE_TYPES))
        .required()
        .min(1),
      maxFileSizeBytes: yup
        .number()
        .integer()
        .min(1)
        .max(MAX_FILE_SIZE_BYTES)
        .default(MAX_FILE_SIZE_BYTES),
    })
    .noUnknown(),
};
