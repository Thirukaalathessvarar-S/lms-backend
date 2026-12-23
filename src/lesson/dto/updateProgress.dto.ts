import * as yup from 'yup';

// The part of the video played since the last update
export class UpdateProgressDto {
  fromSeconds: number;
  toSeconds: number;
}

export const updateProgressSchema: yup.ObjectSchema<UpdateProgressDto> = yup
  .object({
    fromSeconds: yup.number().required().integer().min(0),
    toSeconds: yup
      .number()
      .required()
      .integer()
      .min(yup.ref('fromSeconds'), 'toSeconds must not be before fromSeconds'),
  })
  .noUnknown();
