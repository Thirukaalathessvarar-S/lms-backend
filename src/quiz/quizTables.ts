import type { QuestionTables } from '../question/questionSet.service.js';
import { QuizOption } from './entity/quizOption.entity.js';
import { QuizQuestion } from './entity/quizQuestion.entity.js';

export const QUIZ_TABLES: QuestionTables<QuizQuestion> = {
  question: QuizQuestion,
  option: QuizOption,
};
