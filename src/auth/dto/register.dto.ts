import * as yup from 'yup';
import { accountFields } from '../../user/dto/accountFields.js';

export class RegisterDto {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export const registerSchema: yup.ObjectSchema<RegisterDto> = yup
  .object(accountFields)
  .noUnknown();
