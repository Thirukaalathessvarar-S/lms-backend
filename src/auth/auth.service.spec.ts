import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { hashSync } from 'bcrypt';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import { type User, UserStatus } from '../user/entity/user.entity.js';
import type { UserService } from '../user/user.service.js';
import type { AccountEmailService } from './accountEmail.service.js';
import { AuthService } from './auth.service.js';
import type { UserTokenService } from './userToken.service.js';

const FAST_HASH_ROUNDS = 4;
const student: Partial<User> = {
  id: 'student-1',
  role: Role.Student,
  status: UserStatus.Active,
  passwordHash: hashSync('right-password', FAST_HASH_ROUNDS),
};

function createServiceWith(user: Partial<User> | null) {
  const userService = {
    createUser: vi.fn().mockResolvedValue({ email: 'asha@example.com' }),
    saveNewPassword: vi.fn(),
    findUserWithPasswordHash: vi.fn().mockResolvedValue(user),
    recordLogin: vi.fn(),
  };
  const jwtService = { signAsync: vi.fn().mockResolvedValue('signed-token') };
  const accountEmailService = {
    sendVerificationLink: vi.fn(),
    // Never answers, like a slow mail server
    sendPasswordResetLink: vi.fn(() => new Promise(() => {})),
  };
  const userTokenService = {
    consumeToken: vi.fn().mockResolvedValue('student-1'),
  };
  const manager = { update: vi.fn() };
  const authService = new AuthService(
    userService as unknown as UserService,
    jwtService as unknown as JwtService,
    accountEmailService as unknown as AccountEmailService,
    userTokenService as unknown as UserTokenService,
    createTestTransaction(manager).transactionService,
  );

  return { authService, userService, jwtService, accountEmailService, manager };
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

  it('compares the password even when the email is unknown', async () => {
    const { authService } = createServiceWith(null);
    const startedAt = performance.now();

    await authService
      .login({ email: 'nobody@example.com', password: 'any' })
      .catch(() => undefined);

    // A comparison with a real hash takes far longer than an early refusal
    expect(performance.now() - startedAt).toBeGreaterThan(20);
  });

  it('sends a verification link after registering', async () => {
    const { authService, accountEmailService } = createServiceWith(null);

    await authService.register({
      firstName: 'Asha',
      lastName: 'Rao',
      email: 'asha@example.com',
      password: 'right-password',
    });

    expect(accountEmailService.sendVerificationLink).toHaveBeenCalledWith(
      'asha@example.com',
    );
  });

  it('does not wait for the password reset email', () => {
    const { authService, accountEmailService } = createServiceWith(student);

    expect(authService.forgotPassword('asha@example.com')).toBeUndefined();
    expect(accountEmailService.sendPasswordResetLink).toHaveBeenCalledOnce();
  });

  it('saves the new password for the owner of the token', async () => {
    const { authService, userService } = createServiceWith(student);

    await authService.resetPassword({
      token: 'token',
      newPassword: 'new-password',
    });

    expect(userService.saveNewPassword).toHaveBeenCalledWith(
      'student-1',
      'new-password',
      expect.anything(),
    );
  });

  it('marks the email of the owner of the token as verified', async () => {
    const { authService, manager } = createServiceWith(student);

    await authService.verifyEmail('token');

    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      'student-1',
      { isEmailVerified: true },
    );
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
