import * as yup from 'yup';

export class ExamBatchDto {
  opensAt: Date;
  closesAt: Date;
}

export const examBatchSchema: yup.ObjectSchema<ExamBatchDto> = yup
  .object({
    opensAt: yup.date().required(),
    closesAt: yup.date().required(),
  })
  .noUnknown()
  .test(
    'closes-after-opening',
    'closesAt must be after opensAt',
    ({ opensAt, closesAt }) => closesAt > opensAt,
  );
