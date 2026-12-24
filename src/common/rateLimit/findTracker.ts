import { normalizeIp } from '@nestjs/throttler';
import type { LoggedInUser } from '../decorators/currentUser.decorator.js';

// The body is not checked yet, so it can hold anything
type CountedRequest = {
  ip?: string;
  body?: { email?: unknown };
  user?: LoggedInUser;
};

// A class on one Wi-Fi shares an IP, so logged-in users are counted one by one
export function findUserOrIpTracker(request: CountedRequest): string {
  return request.user?.id ?? findIpTracker(request);
}

export function findIpAndEmailTracker(request: CountedRequest): string {
  return `${findIpTracker(request)} ${findEmailTracker(request)}`;
}

// Limits run before the body is checked and cleaned, so this cleans the email
// the same way the DTO does
export function findEmailTracker(request: CountedRequest): string {
  return String(request.body?.email).trim().toLowerCase();
}

// One home or phone has many IPv6 addresses, and this counts them as one
function findIpTracker(request: CountedRequest): string {
  return normalizeIp(request.ip ?? '');
}
