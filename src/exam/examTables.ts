import type { QuestionTables } from '../question/questionSet.service.js';
import { ExamOption } from './entity/examOption.entity.js';
import { ExamQuestion } from './entity/examQuestion.entity.js';

export const EXAM_TABLES: QuestionTables<ExamQuestion> = {
  question: ExamQuestion,
  option: ExamOption,
};
