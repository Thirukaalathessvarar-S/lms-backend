import { applyDecorators, SetMetadata } from '@nestjs/common';
import { hours, minutes, Throttle } from '@nestjs/throttler';
import { createRouteKey } from './createRouteKey.js';
import { findEmailTracker, findIpAndEmailTracker } from './findTracker.js';

export const HAS_EMAIL_LIMIT_KEY = 'hasEmailLimit';

export const LimitPerIpEachMinute = (limit: number) =>
  Throttle({
    default: { limit, ttl: minutes(1), generateKey: createRouteKey },
  });

export const LimitPerIpEachHour = (limit: number) =>
  Throttle({ default: { limit, ttl: hours(1), generateKey: createRouteKey } });

export const LimitPerEmailEachHour = (limit: number) =>
  applyDecorators(
    SetMetadata(HAS_EMAIL_LIMIT_KEY, true),
    Throttle({
      email: { limit, ttl: hours(1), getTracker: findEmailTracker },
    }),
  );

// Counts the IP too. With the email alone, a stranger could lock someone out.
export const LimitPerIpAndEmailEachMinute = (limit: number) =>
  applyDecorators(
    SetMetadata(HAS_EMAIL_LIMIT_KEY, true),
    Throttle({
      email: { limit, ttl: minutes(1), getTracker: findIpAndEmailTracker },
    }),
  );
