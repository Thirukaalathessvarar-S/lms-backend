import type { ExecutionContext } from '@nestjs/common';

// Counts this route apart from all the others
export function createRouteKey(
  context: ExecutionContext,
  tracker: string,
  limitName: string,
): string {
  const controllerName = context.getClass().name;
  const methodName = context.getHandler().name;

  return `${controllerName}.${methodName}-${limitName}-${tracker}`;
}
