import * as yup from 'yup';
import { reviewFields } from './reviewFields.js';

export class UpdateReviewDto {
  rating?: number;
  body?: string;
}

export const updateReviewSchema: yup.ObjectSchema<UpdateReviewDto> = yup
  .object(reviewFields)
  .noUnknown();
