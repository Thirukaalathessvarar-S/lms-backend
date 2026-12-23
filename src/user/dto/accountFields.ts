import * as yup from 'yup';

const MIN_PASSWORD_LENGTH = 8;
// bcrypt ignores everything after 72 bytes
const MAX_PASSWORD_BYTES = 72;

export const accountFields = {
  firstName: yup.string().trim().required().max(50),
  lastName: yup.string().trim().required().max(50),
  email: yup.string().trim().lowercase().required().email().max(255),
  password: yup
    .string()
    .required()
    .min(MIN_PASSWORD_LENGTH)
    .test(
      'password-bytes',
      'password is too long',
      (password) => Buffer.byteLength(password) <= MAX_PASSWORD_BYTES,
    ),
};
