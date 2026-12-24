import * as yup from 'yup';

export class FlagDto {
  isFlagged: boolean;
}

export const flagSchema: yup.ObjectSchema<FlagDto> = yup
  .object({ isFlagged: yup.boolean().required() })
  .noUnknown();
