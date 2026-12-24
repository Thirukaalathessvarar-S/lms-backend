import { parseCorsOrigins } from './parseCorsOrigins.js';

describe('parseCorsOrigins', () => {
  it('reads a list with commas', () => {
    const origins = parseCorsOrigins('https://a.com, http://localhost:5173');

    expect(origins).toEqual(['https://a.com', 'http://localhost:5173']);
  });

  it.each([undefined, '', ' , ', '*', 'a.com', 'https://a.com/', 'null'])(
    'refuses %j',
    (value) => {
      expect(() => parseCorsOrigins(value)).toThrow('CORS_ORIGINS');
    },
  );
});
