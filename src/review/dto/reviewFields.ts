import * as yup from 'yup';

export const reviewFields = {
  rating: yup.number().integer().min(1).max(5),
  body: yup.string().trim().min(1).max(2000),
};
