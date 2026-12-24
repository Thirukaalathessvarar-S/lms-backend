import * as yup from 'yup';
import { accountFields } from '../../user/dto/accountFields.js';

export class EmailDto {
  email: string;
}

export const emailSchema: yup.ObjectSchema<EmailDto> = yup
  .object({ email: accountFields.email })
  .noUnknown();
