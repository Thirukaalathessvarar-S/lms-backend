import * as yup from 'yup';

export class SaveExamAnswerDto {
  // Checked in full later, when the type of the question is known. Null
  // removes the answer.
  answer: object | null;
}

export const saveExamAnswerSchema: yup.ObjectSchema<SaveExamAnswerDto> = yup
  .object({ answer: yup.mixed<object>().nullable().default(null) })
  .noUnknown();
