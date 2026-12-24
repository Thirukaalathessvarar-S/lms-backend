import * as yup from 'yup';

export class PenaltyDto {
  // The marks to take away from the answer
  penaltyPoints: number;
  reason: string;
}

export const penaltySchema: yup.ObjectSchema<PenaltyDto> = yup
  .object({
    penaltyPoints: yup.number().required().moreThan(0).max(1000),
    reason: yup.string().trim().required().max(2000),
  })
  .noUnknown();
