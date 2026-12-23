import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../constants/role.js';
import type { LoggedInUser } from '../decorators/currentUser.decorator.js';
import { MINIMUM_ROLE_KEY } from '../decorators/roles.decorator.js';
import { hasMinimumRole } from '../utils/hasMinimumRole.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const minimumRole = this.reflector.getAllAndOverride<Role | undefined>(
      MINIMUM_ROLE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!minimumRole) {
      return true;
    }

    const user: LoggedInUser = context.switchToHttp().getRequest().user;

    return hasMinimumRole(user.role, minimumRole);
  }
}
