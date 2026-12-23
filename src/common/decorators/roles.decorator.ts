import { SetMetadata } from '@nestjs/common';
import { Role } from '../constants/role.js';

export const MINIMUM_ROLE_KEY = 'minimumRole';

export const Roles = (minimumRole: Role) =>
  SetMetadata(MINIMUM_ROLE_KEY, minimumRole);
