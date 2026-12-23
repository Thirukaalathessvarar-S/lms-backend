import * as yup from 'yup';

const MAX_LESSONS_PER_COURSE = 500;
const MAX_DURATION_SECONDS = 24 * 60 * 60;

export const lessonFields = {
  title: yup.string().trim().min(1).max(120),
  order: yup.number().integer().min(1).max(MAX_LESSONS_PER_COURSE),
  videoUrl: yup.string().trim().url().max(2048),
  durationSeconds: yup.number().integer().min(1).max(MAX_DURATION_SECONDS),
  notes: yup.string().trim().max(50_000),
  isFreePreview: yup.boolean(),
};
