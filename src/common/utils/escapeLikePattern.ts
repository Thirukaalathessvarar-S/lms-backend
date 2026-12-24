// Without this, `%` and `_` in a search text would match anything
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}
