import { Role } from '../constants/role.js';

const ROLES_LOWEST_TO_HIGHEST = [
  Role.Student,
  Role.Teacher,
  Role.Admin,
  Role.SuperAdmin,
];

export function hasMinimumRole(userRole: Role, minimumRole: Role): boolean {
  const userLevel = ROLES_LOWEST_TO_HIGHEST.indexOf(userRole);
  const minimumLevel = ROLES_LOWEST_TO_HIGHEST.indexOf(minimumRole);

  return userLevel >= minimumLevel;
}
