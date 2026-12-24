import * as yup from 'yup';

export class MarkExamAnswerDto {
  // Only for essay and file answers. The system marks the others.
  points?: number;
  feedback?: string | null;
}

export const markExamAnswerSchema: yup.ObjectSchema<MarkExamAnswerDto> = yup
  .object({
    points: yup.number().min(0).max(1000),
    feedback: yup.string().trim().max(10_000).nullable(),
  })
  .noUnknown();
