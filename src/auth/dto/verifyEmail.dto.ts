import * as yup from 'yup';

const TOKEN_CHARACTERS = /^[\w-]{43}$/;

export const tokenField = yup
  .string()
  .required()
  .matches(TOKEN_CHARACTERS, 'This link is not valid or has expired');

export class VerifyEmailDto {
  token: string;
}

export const verifyEmailSchema: yup.ObjectSchema<VerifyEmailDto> = yup
  .object({ token: tokenField })
  .noUnknown();
