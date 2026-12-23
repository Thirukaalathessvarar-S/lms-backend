import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { Role } from '../constants/role.js';
import { RolesGuard } from './roles.guard.js';

function canUserEnter(userRole: Role, minimumRole?: Role): boolean {
  const reflector = { getAllAndOverride: () => minimumRole };
  const context = {
    getHandler: vi.fn(),
    getClass: vi.fn(),
    switchToHttp: () => ({ getRequest: () => ({ user: { role: userRole } }) }),
  };
  const rolesGuard = new RolesGuard(reflector as unknown as Reflector);

  return rolesGuard.canActivate(context as unknown as ExecutionContext);
}

describe('RolesGuard', () => {
  it('lets in the exact role', () => {
    expect(canUserEnter(Role.Teacher, Role.Teacher)).toBe(true);
  });

  it('lets in a higher role', () => {
    expect(canUserEnter(Role.SuperAdmin, Role.Teacher)).toBe(true);
  });

  it('refuses a lower role', () => {
    expect(canUserEnter(Role.Admin, Role.SuperAdmin)).toBe(false);
  });

  it('lets in everyone when the route names no role', () => {
    expect(canUserEnter(Role.Student)).toBe(true);
  });
});
