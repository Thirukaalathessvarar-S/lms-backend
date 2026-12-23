import * as yup from 'yup';
import { idSchema } from '../../common/schema/idSchema.js';

export class CreateEnrollmentDto {
  courseId: string;
}

export const createEnrollmentSchema: yup.ObjectSchema<CreateEnrollmentDto> = yup
  .object({ courseId: idSchema })
  .noUnknown();
