import { Role } from '../constants/role.js';
import {
  findEmailTracker,
  findIpAndEmailTracker,
  findUserOrIpTracker,
} from './findTracker.js';

describe('findTracker', () => {
  it('counts a logged-in user by id and a visitor by IP', () => {
    const user = { id: 'user-1', role: Role.Student };

    expect(findUserOrIpTracker({ ip: '1.2.3.4', user })).toBe('user-1');
    expect(findUserOrIpTracker({ ip: '1.2.3.4' })).toBe('1.2.3.4');
  });

  it('counts the same email once, however it is written', () => {
    const tracker = findEmailTracker({ body: { email: ' Asha@Example.com ' } });

    expect(tracker).toBe('asha@example.com');
  });

  it('keeps two IPs apart for the same email', () => {
    const body = { email: 'asha@example.com' };

    expect(findIpAndEmailTracker({ ip: '1.2.3.4', body })).not.toBe(
      findIpAndEmailTracker({ ip: '5.6.7.8', body }),
    );
  });

  it('accepts a request without a body', () => {
    expect(() => findEmailTracker({ ip: '1.2.3.4' })).not.toThrow();
  });
});
