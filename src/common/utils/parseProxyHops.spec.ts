import { parseProxyHops } from './parseProxyHops.js';

describe('parseProxyHops', () => {
  it.each([
    [undefined, 0],
    ['', 0],
    ['2', 2],
  ])('reads %j as %i', (value, hops) => {
    expect(parseProxyHops(value)).toBe(hops);
  });

  it.each(['true', '-1', '1.5', 'loopback'])('refuses %j', (value) => {
    expect(() => parseProxyHops(value)).toThrow('TRUST_PROXY_HOPS');
  });
});
