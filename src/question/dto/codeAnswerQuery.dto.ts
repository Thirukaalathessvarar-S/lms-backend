import * as yup from 'yup';

const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 50;

export enum CodeAnswerSelection {
  Random = 'random',
  PassedAll = 'passed_all',
  Flagged = 'flagged',
}

export class CodeAnswerQueryDto {
  selection: CodeAnswerSelection;
  limit: number;
}

export const codeAnswerQuerySchema: yup.ObjectSchema<CodeAnswerQueryDto> = yup
  .object({
    selection: yup
      .string<CodeAnswerSelection>()
      .oneOf(Object.values(CodeAnswerSelection))
      .default(CodeAnswerSelection.Random),
    limit: yup.number().integer().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  })
  .noUnknown();
