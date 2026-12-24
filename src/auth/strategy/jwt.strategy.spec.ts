import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Role } from '../../common/constants/role.js';
import type { User } from '../../user/entity/user.entity.js';
import type { UserService } from '../../user/user.service.js';
import { JwtStrategy } from './jwt.strategy.js';

const CHANGED_AT_SECONDS = 1_800_000_000;
const user = {
  id: 'user-1',
  role: Role.Student,
  passwordChangedAt: new Date(CHANGED_AT_SECONDS * 1000 + 900),
} as User;

function validateTokenFrom(issuedAtSeconds: number, foundUser: User | null) {
  const jwtStrategy = new JwtStrategy(
    { getOrThrow: () => 'secret' } as unknown as ConfigService,
    { findActiveUser: async () => foundUser } as unknown as UserService,
  );

  return jwtStrategy.validate({
    sub: 'user-1',
    role: Role.Student,
    iat: issuedAtSeconds,
  });
}

describe('JwtStrategy', () => {
  it('refuses a login from before the password change', async () => {
    await expect(
      validateTokenFrom(CHANGED_AT_SECONDS - 1, user),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('accepts a login in the same second as the password change', async () => {
    await expect(validateTokenFrom(CHANGED_AT_SECONDS, user)).resolves.toEqual({
      id: 'user-1',
      role: Role.Student,
    });
  });

  it('accepts every login of a user who never changed the password', async () => {
    const newUser = { ...user, passwordChangedAt: null };

    await expect(validateTokenFrom(1, newUser)).resolves.toBeDefined();
  });

  it('refuses a user who is suspended or gone', async () => {
    await expect(validateTokenFrom(CHANGED_AT_SECONDS, null)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
