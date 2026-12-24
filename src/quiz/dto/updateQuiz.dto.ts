import * as yup from 'yup';
import type { QuestionContent } from '../../question/questionContent.js';
import { QuizType } from '../entity/quiz.entity.js';
import { quizFields, quizQuestionsSchema } from './quizFields.js';

export class UpdateQuizDto {
  title?: string;
  type?: QuizType;
  timeLimitSeconds?: number | null;
  passPercent?: number;
  isRequired?: boolean;
  // The whole list. A question that is left out is deleted.
  questions?: QuestionContent[];
}

export const updateQuizSchema: yup.ObjectSchema<UpdateQuizDto> = yup
  .object({ ...quizFields, questions: quizQuestionsSchema })
  .noUnknown();
