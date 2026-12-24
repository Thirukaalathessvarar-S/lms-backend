import * as yup from 'yup';

export class UpdateProfileDto {
  firstName?: string;
  lastName?: string;
  // Null removes the avatar
  avatarUrl?: string | null;
}

export const updateProfileSchema: yup.ObjectSchema<UpdateProfileDto> = yup
  .object({
    firstName: yup.string().trim().min(1).max(50),
    lastName: yup.string().trim().min(1).max(50),
    avatarUrl: yup.string().trim().url().min(1).max(2048).nullable(),
  })
  .noUnknown();
