import * as yup from 'yup';

export class BatchNameDto {
  name: string;
}

export const batchNameSchema: yup.ObjectSchema<BatchNameDto> = yup
  .object({ name: yup.string().trim().required().max(80) })
  .noUnknown();
