import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../constants/role.js';

export type LoggedInUser = {
  id: string;
  role: Role;
};

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): LoggedInUser =>
    context.switchToHttp().getRequest().user,
);
