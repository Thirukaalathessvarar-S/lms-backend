import * as yup from 'yup';

const SLUG_CHARACTERS = /^[a-z0-9-]+$/;

export const courseSlugSchema = yup
  .string()
  .required()
  .max(120)
  .matches(SLUG_CHARACTERS, 'Invalid course address');
