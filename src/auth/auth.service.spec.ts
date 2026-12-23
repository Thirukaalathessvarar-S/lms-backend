import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { hashSync } from 'bcrypt';
import { Role } from '../common/constants/role.js';
import { type User, UserStatus } from '../user/entity/user.entity.js';
import type { UserService } from '../user/user.service.js';
import { AuthService } from './auth.service.js';

const FAST_HASH_ROUNDS = 4;
const student: Partial<User> = {
  id: 'student-1',
  role: Role.Student,
  status: UserStatus.Active,
  passwordHash: hashSync('right-password', FAST_HASH_ROUNDS),
};

function createServiceWith(user: Partial<User> | null) {
  const userService = {
    createUser: vi.fn(),
    findUserWithPasswordHash: vi.fn().mockResolvedValue(user),
    recordLogin: vi.fn(),
  };
  const jwtService = { signAsync: vi.fn().mockResolvedValue('signed-token') };
  const authService = new AuthService(
    userService as unknown as UserService,
    jwtService as unknown as JwtService,
  );

  return { authService, userService, jwtService };
}

describe('AuthService', () => {
  it('always registers a student', async () => {
    const { authService, userService } = createServiceWith(null);
    const registerDto = {
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.com',
      password: 'right-password',
    };

    await authService.register(registerDto);

    expect(userService.createUser).toHaveBeenCalledWith(
      registerDto,
      Role.Student,
    );
  });

  it('signs the user id and role, and never returns the password hash', async () => {
    const { authService, jwtService } = createServiceWith(student);

    const loginResponse = await authService.login({
      email: 'asha@example.com',
      password: 'right-password',
    });

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: 'student-1',
      role: Role.Student,
    });
    expect(loginResponse.user).not.toHaveProperty('passwordHash');
  });

  it('refuses a wrong password', async () => {
    const { authService } = createServiceWith(student);

    await expect(
      authService.login({ email: 'asha@example.com', password: 'wrong' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('refuses an unknown email', async () => {
    const { authService } = createServiceWith(null);

    await expect(
      authService.login({ email: 'nobody@example.com', password: 'any' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('refuses a suspended user', async () => {
    const { authService } = createServiceWith({
      ...student,
      status: UserStatus.Suspended,
    });

    await expect(
      authService.login({
        email: 'asha@example.com',
        password: 'right-password',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
