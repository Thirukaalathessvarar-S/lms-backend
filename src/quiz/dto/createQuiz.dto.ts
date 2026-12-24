import * as yup from 'yup';
import type { QuestionContent } from '../../question/questionContent.js';
import { QuizType } from '../entity/quiz.entity.js';
import { quizFields, quizQuestionsSchema } from './quizFields.js';

export class CreateQuizDto {
  title: string;
  type: QuizType;
  timeLimitSeconds?: number | null;
  passPercent: number;
  isRequired: boolean;
  questions: QuestionContent[];
}

export const createQuizSchema: yup.ObjectSchema<CreateQuizDto> = yup
  .object({
    title: quizFields.title.required(),
    type: quizFields.type.default(QuizType.Normal),
    timeLimitSeconds: quizFields.timeLimitSeconds,
    passPercent: quizFields.passPercent.required(),
    isRequired: quizFields.isRequired.default(false),
    questions: quizQuestionsSchema.required(),
  })
  .noUnknown();
