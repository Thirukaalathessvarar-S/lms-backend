import * as yup from 'yup';
import type { QuestionContent } from '../../question/questionContent.js';
import { ExamMode } from '../entity/exam.entity.js';
import { examFields, examQuestionsSchema } from './examFields.js';

export class UpdateExamDto {
  title?: string;
  instructions?: string;
  isPublished?: boolean;
  isMandatory?: boolean;
  mode?: ExamMode;
  windowDays?: number | null;
  timeLimitSeconds?: number;
  questionCount?: number;
  passPercent?: number;
  maxAttempts?: number;
  retryWaitHours?: number;
  // The whole pool. A question that is left out is deleted.
  questions?: QuestionContent[];
}

export const updateExamSchema: yup.ObjectSchema<UpdateExamDto> = yup
  .object({ ...examFields, questions: examQuestionsSchema })
  .noUnknown();
