import * as yup from 'yup';
import { accountFields } from '../../user/dto/accountFields.js';
import { tokenField } from './verifyEmail.dto.js';

export class ResetPasswordDto {
  token: string;
  newPassword: string;
}

export const resetPasswordSchema: yup.ObjectSchema<ResetPasswordDto> = yup
  .object({ token: tokenField, newPassword: accountFields.password })
  .noUnknown();
