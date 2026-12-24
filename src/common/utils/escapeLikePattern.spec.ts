import { escapeLikePattern } from './escapeLikePattern.js';

describe('escapeLikePattern', () => {
  it('makes the special characters of a search ordinary', () => {
    expect(escapeLikePattern('100%_\\')).toBe('100\\%\\_\\\\');
  });
});
