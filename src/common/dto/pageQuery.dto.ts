import * as yup from 'yup';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

export class PageQueryDto {
  skip: number;
  limit: number;
}

export const pageQuerySchema: yup.ObjectSchema<PageQueryDto> = yup
  .object({
    skip: yup.number().integer().min(0).default(0),
    limit: yup.number().integer().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  })
  .noUnknown();
