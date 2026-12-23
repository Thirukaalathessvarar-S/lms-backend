import * as yup from 'yup';

export class ReviewNoteDto {
  reviewNote: string;
}

export const reviewNoteSchema: yup.ObjectSchema<ReviewNoteDto> = yup
  .object({ reviewNote: yup.string().trim().required().max(2000) })
  .noUnknown();
