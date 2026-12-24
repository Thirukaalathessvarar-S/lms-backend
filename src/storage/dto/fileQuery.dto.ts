import * as yup from 'yup';

export class FileQueryDto {
  key: string;
}

export const fileQuerySchema: yup.ObjectSchema<FileQueryDto> = yup
  .object({ key: yup.string().required().max(500) })
  .noUnknown();
