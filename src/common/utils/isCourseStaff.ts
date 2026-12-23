import { Role } from '../constants/role.js';
import type { LoggedInUser } from '../decorators/currentUser.decorator.js';
import { hasMinimumRole } from './hasMinimumRole.js';

export function isCourseStaff(
  course: { teacherId: string },
  user: LoggedInUser,
): boolean {
  const isCourseTeacher = course.teacherId === user.id;

  return isCourseTeacher || hasMinimumRole(user.role, Role.Admin);
}
