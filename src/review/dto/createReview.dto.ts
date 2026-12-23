import * as yup from 'yup';
import { idSchema } from '../../common/schema/idSchema.js';
import { reviewFields } from './reviewFields.js';

export class CreateReviewDto {
  courseId: string;
  rating: number;
  body: string;
}

export const createReviewSchema: yup.ObjectSchema<CreateReviewDto> = yup
  .object({
    courseId: idSchema,
    rating: reviewFields.rating.required(),
    body: reviewFields.body.required(),
  })
  .noUnknown();
