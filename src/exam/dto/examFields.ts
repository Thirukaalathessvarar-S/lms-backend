import * as yup from 'yup';
import { createQuestionSchema } from '../../question/questionContent.js';
import { EXAM_QUESTION_TYPES } from '../../question/questionType.js';
import { ExamMode } from '../entity/exam.entity.js';

const MAX_POOL_SIZE = 500;
const MAX_WINDOW_DAYS = 365;
const MAX_TIME_LIMIT_SECONDS = 24 * 60 * 60;
const MAX_ATTEMPTS = 100;
const MAX_RETRY_WAIT_HOURS = 365 * 24;

export const examFields = {
  title: yup.string().trim().min(1).max(120),
  instructions: yup.string().trim().max(50_000),
  isPublished: yup.boolean(),
  isMandatory: yup.boolean(),
  mode: yup.string<ExamMode>().oneOf(Object.values(ExamMode)),
  windowDays: yup.number().integer().min(1).max(MAX_WINDOW_DAYS).nullable(),
  timeLimitSeconds: yup.number().integer().min(1).max(MAX_TIME_LIMIT_SECONDS),
  questionCount: yup.number().integer().min(1).max(MAX_POOL_SIZE),
  passPercent: yup.number().integer().min(1).max(100),
  maxAttempts: yup.number().integer().min(1).max(MAX_ATTEMPTS),
  retryWaitHours: yup.number().integer().min(0).max(MAX_RETRY_WAIT_HOURS),
};

export const examQuestionsSchema = yup
  .array()
  .of(createQuestionSchema(EXAM_QUESTION_TYPES))
  .min(1)
  .max(MAX_POOL_SIZE);
