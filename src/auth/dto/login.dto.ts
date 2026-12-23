import * as yup from 'yup';

export class LoginDto {
  email: string;
  password: string;
}

export const loginSchema: yup.ObjectSchema<LoginDto> = yup
  .object({
    email: yup.string().trim().lowercase().required(),
    password: yup.string().required(),
  })
  .noUnknown();
