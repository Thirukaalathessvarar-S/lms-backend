import * as yup from 'yup';

export class GradeSubmissionDto {
  marks: number;
  feedback: string | null;
}

export const gradeSubmissionSchema: yup.ObjectSchema<GradeSubmissionDto> = yup
  .object({
    marks: yup.number().required().integer().min(0),
    feedback: yup.string().trim().max(10_000).nullable().default(null),
  })
  .noUnknown();
