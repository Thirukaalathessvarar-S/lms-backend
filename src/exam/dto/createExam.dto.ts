import * as yup from 'yup';
import type { QuestionContent } from '../../question/questionContent.js';
import { ExamMode } from '../entity/exam.entity.js';
import { examFields, examQuestionsSchema } from './examFields.js';

export class CreateExamDto {
  title: string;
  instructions: string;
  isPublished: boolean;
  isMandatory: boolean;
  mode: ExamMode;
  windowDays: number | null;
  timeLimitSeconds: number;
  questionCount: number;
  passPercent: number;
  maxAttempts: number;
  retryWaitHours: number;
  questions: QuestionContent[];
}

export const createExamSchema: yup.ObjectSchema<CreateExamDto> = yup
  .object({
    title: examFields.title.required(),
    instructions: examFields.instructions.default(''),
    isPublished: examFields.isPublished.default(false),
    isMandatory: examFields.isMandatory.default(false),
    mode: examFields.mode.default(ExamMode.SelfPaced),
    windowDays: examFields.windowDays.default(null),
    timeLimitSeconds: examFields.timeLimitSeconds.required(),
    questionCount: examFields.questionCount.required(),
    passPercent: examFields.passPercent.required(),
    maxAttempts: examFields.maxAttempts.default(1),
    retryWaitHours: examFields.retryWaitHours.default(0),
    questions: examQuestionsSchema.required(),
  })
  .noUnknown();
