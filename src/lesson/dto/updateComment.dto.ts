import * as yup from 'yup';

export const commentBodySchema = yup.string().trim().required().max(2000);

export class UpdateCommentDto {
  body: string;
}

export const updateCommentSchema: yup.ObjectSchema<UpdateCommentDto> = yup
  .object({ body: commentBodySchema })
  .noUnknown();
