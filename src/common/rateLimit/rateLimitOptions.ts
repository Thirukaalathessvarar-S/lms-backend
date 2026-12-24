import type { ExecutionContext } from '@nestjs/common';
import { minutes, type ThrottlerModuleOptions } from '@nestjs/throttler';
import { createRouteKey } from './createRouteKey.js';
import { findUserOrIpTracker } from './findTracker.js';
import { HAS_EMAIL_LIMIT_KEY } from './rateLimit.decorator.js';

const USER_LIMIT_PER_MINUTE = 300;
const VISITOR_LIMIT_PER_MINUTE = 100;

// The counts are kept in memory, which is right for one server. Two or more need
// shared storage such as Redis.
export const rateLimitOptions: ThrottlerModuleOptions = {
  setHeaders: false,
  throttlers: [
    {
      name: 'default',
      ttl: minutes(1),
      limit: (context) =>
        isLoggedIn(context) ? USER_LIMIT_PER_MINUTE : VISITOR_LIMIT_PER_MINUTE,
      getTracker: findUserOrIpTracker,
      // One count for all routes together, unless a route sets its own limit
      generateKey: (_context, tracker) => tracker,
    },
    {
      name: 'email',
      // Each route that uses this limit sets its own numbers
      ttl: minutes(1),
      limit: 1,
      skipIf: (context) => !hasEmailLimit(context),
      generateKey: createRouteKey,
    },
  ],
};

function isLoggedIn(context: ExecutionContext): boolean {
  return Boolean(context.switchToHttp().getRequest().user);
}

function hasEmailLimit(context: ExecutionContext): boolean {
  return Reflect.hasMetadata(HAS_EMAIL_LIMIT_KEY, context.getHandler());
}
