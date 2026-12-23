import * as yup from 'yup';

export const certificateCodeSchema = yup
  .string()
  .required()
  .matches(/^[a-f0-9]{40}$/, 'Invalid certificate code');
