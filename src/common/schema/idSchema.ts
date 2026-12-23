import * as yup from 'yup';

export const idSchema = yup.string().required().uuid('Invalid id');
