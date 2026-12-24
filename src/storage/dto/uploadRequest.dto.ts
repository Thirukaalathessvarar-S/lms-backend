import * as yup from 'yup';
import { FileType, MAX_FILE_SIZE_BYTES } from '../storedFile.js';

export class UploadRequestDto {
  name: string;
  type: FileType;
  sizeBytes: number;
}

export const uploadRequestSchema: yup.ObjectSchema<UploadRequestDto> = yup
  .object({
    name: yup.string().trim().required().max(200),
    type: yup.string<FileType>().required().oneOf(Object.values(FileType)),
    sizeBytes: yup
      .number()
      .required()
      .integer()
      .min(1)
      .max(MAX_FILE_SIZE_BYTES),
  })
  .noUnknown();
