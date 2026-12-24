import * as yup from 'yup';

const MAX_TESTS = 50;

export class RerunDto {
  // What the teacher's browser found when it ran the code again
  passedTests: boolean[];
}

export const rerunSchema: yup.ObjectSchema<RerunDto> = yup
  .object({
    passedTests: yup
      .array()
      .of(yup.boolean().required())
      .required()
      .max(MAX_TESTS),
  })
  .noUnknown();
