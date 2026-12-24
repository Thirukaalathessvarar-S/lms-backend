import * as yup from 'yup';

export enum FileType {
  Pdf = 'pdf',
  Docx = 'docx',
  Zip = 'zip',
  Jpg = 'jpg',
  Png = 'png',
  Csv = 'csv',
}

export const CONTENT_TYPES: Record<FileType, string> = {
  [FileType.Pdf]: 'application/pdf',
  [FileType.Docx]:
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  [FileType.Zip]: 'application/zip',
  [FileType.Jpg]: 'image/jpeg',
  [FileType.Png]: 'image/png',
  [FileType.Csv]: 'text/csv',
};

export const HANDED_IN_FILE_TYPES = [
  FileType.Pdf,
  FileType.Docx,
  FileType.Zip,
  FileType.Jpg,
  FileType.Png,
];

export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

// What the database keeps of a file. The file itself is in Object Storage.
export type StoredFile = {
  key: string;
  name: string;
  type: FileType;
  sizeBytes: number;
};

export const storedFileSchema: yup.ObjectSchema<StoredFile> = yup
  .object({
    key: yup.string().required().max(500),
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
