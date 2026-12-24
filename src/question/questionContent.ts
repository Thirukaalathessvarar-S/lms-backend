import * as yup from 'yup';
import { type QuestionSettings, SETTINGS_SCHEMAS } from './questionSettings.js';
import { OPTION_QUESTION_TYPES, QuestionType } from './questionType.js';

const MAX_OPTIONS = 20;
const MAX_MARKS = 1000;

export type OptionContent = {
  body: string;
  isCorrect: boolean;
};

export type QuestionContent = {
  // Set for a question that already exists. Without it a new one is added.
  id?: string;
  body: string;
  type: QuestionType;
  settings: QuestionSettings;
  explanation: string | null;
  options: OptionContent[];
  marks: number;
};

const optionSchema: yup.ObjectSchema<OptionContent> = yup
  .object({
    body: yup.string().trim().required().max(1000),
    isCorrect: yup.boolean().required(),
  })
  .noUnknown();

export function createQuestionSchema(
  allowedTypes: QuestionType[],
): yup.ObjectSchema<QuestionContent> {
  return yup
    .object({
      id: yup.string().uuid('Invalid id'),
      body: yup.string().trim().required().max(5000),
      type: yup.string<QuestionType>().required().oneOf(allowedTypes),
      settings: yup
        .mixed<QuestionSettings>()
        .required()
        .default({})
        .when('type', ([type]: QuestionType[], schema) =>
          type in SETTINGS_SCHEMAS ? SETTINGS_SCHEMAS[type] : schema,
        ),
      explanation: yup.string().trim().max(5000).nullable().default(null),
      options: yup.array().of(optionSchema).max(MAX_OPTIONS).default([]),
      marks: yup.number().moreThan(0).max(MAX_MARKS).default(1),
    })
    .noUnknown()
    .test('options-fit-type', (question, context) => {
      const problem = findOptionProblem(question.type, question.options);

      return problem === null || context.createError({ message: problem });
    });
}

function findOptionProblem(
  type: QuestionType,
  options: OptionContent[],
): string | null {
  if (!OPTION_QUESTION_TYPES.includes(type)) {
    return options.length > 0 ? `a ${type} question has no options` : null;
  }

  if (options.length < 2) {
    return 'a question needs at least 2 options';
  }

  const correctCount = options.filter((option) => option.isCorrect).length;
  if (type === QuestionType.Multiple) {
    return correctCount === 0 ? 'choose at least one correct option' : null;
  }
  if (correctCount !== 1) {
    return 'choose exactly one correct option';
  }

  const optionBodies = options.map((option) => option.body).join();
  const isTrueFalse = type === QuestionType.TrueFalse;
  if (isTrueFalse && optionBodies !== 'True,False') {
    return 'the options must be True and False, in this order';
  }

  return null;
}
