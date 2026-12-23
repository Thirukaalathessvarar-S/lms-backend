import * as yup from 'yup';
import { Role } from '../../common/constants/role.js';
import { accountFields } from './accountFields.js';

export type StaffRole = Role.Admin | Role.Teacher;

const STAFF_ROLES: StaffRole[] = [Role.Admin, Role.Teacher];

export class CreateStaffUserDto {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: StaffRole;
}

export const createStaffUserSchema: yup.ObjectSchema<CreateStaffUserDto> = yup
  .object({
    ...accountFields,
    role: yup.string<StaffRole>().required().oneOf(STAFF_ROLES),
  })
  .noUnknown();
