import * as yup from 'yup';
import { createQuestionSchema } from '../../question/questionContent.js';
import { QUIZ_QUESTION_TYPES } from '../../question/questionType.js';
import { QuizType } from '../entity/quiz.entity.js';

const MAX_QUESTIONS = 100;
const MAX_TIME_LIMIT_SECONDS = 24 * 60 * 60;

// Every quiz question is worth 1 point
const quizQuestionSchema = createQuestionSchema(QUIZ_QUESTION_TYPES).shape({
  marks: yup.number().oneOf([1]).default(1),
});

export const quizFields = {
  title: yup.string().trim().min(1).max(120),
  type: yup.string<QuizType>().oneOf(Object.values(QuizType)),
  timeLimitSeconds: yup
    .number()
    .integer()
    .min(1)
    .max(MAX_TIME_LIMIT_SECONDS)
    .nullable(),
  passPercent: yup.number().integer().min(1).max(100),
  isRequired: yup.boolean(),
};

export const quizQuestionsSchema = yup
  .array()
  .of(quizQuestionSchema)
  .min(1)
  .max(MAX_QUESTIONS);
