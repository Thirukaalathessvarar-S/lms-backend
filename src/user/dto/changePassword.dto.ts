import * as yup from 'yup';
import { accountFields } from './accountFields.js';

export class ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export const changePasswordSchema: yup.ObjectSchema<ChangePasswordDto> = yup
  .object({
    currentPassword: yup.string().required(),
    newPassword: accountFields.password,
  })
  .noUnknown();
