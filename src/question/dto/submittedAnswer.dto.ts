import * as yup from 'yup';

export class SubmittedAnswerDto {
  questionId: string;
  // Checked in full later, when the type of the question is known
  answer: object | null;
}

export const submittedAnswerSchema: yup.ObjectSchema<SubmittedAnswerDto> = yup
  .object({
    questionId: yup.string().required().uuid('Invalid id'),
    answer: yup.mixed<object>().nullable().default(null),
  })
  .noUnknown();
