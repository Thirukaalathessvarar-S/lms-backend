import * as yup from 'yup';
import { commentBodySchema } from './updateComment.dto.js';

export class CreateCommentDto {
  body: string;
  parentId?: string;
}

export const createCommentSchema: yup.ObjectSchema<CreateCommentDto> = yup
  .object({
    body: commentBodySchema,
    parentId: yup.string().uuid('Invalid id'),
  })
  .noUnknown();
