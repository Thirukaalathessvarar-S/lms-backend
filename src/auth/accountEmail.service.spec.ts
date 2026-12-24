import { Logger } from '@nestjs/common';
import type { EmailService } from '../notification/email.service.js';
import { type User, UserStatus } from '../user/entity/user.entity.js';
import type { UserService } from '../user/user.service.js';
import { AccountEmailService } from './accountEmail.service.js';
import type { UserTokenService } from './userToken.service.js';

const student = {
  id: 'student-1',
  email: 'asha@example.com',
  status: UserStatus.Active,
  isEmailVerified: false,
};

function createServiceWith(user: Partial<User> | null) {
  const emailService = { sendEmail: vi.fn() };
  const accountEmailService = new AccountEmailService(
    { findUserByEmail: async () => user } as unknown as UserService,
    { createToken: async () => 'secret-token' } as unknown as UserTokenService,
    emailService as unknown as EmailService,
  );

  return { accountEmailService, emailService };
}

describe('AccountEmailService', () => {
  it('puts the token after the # of the link', async () => {
    const { accountEmailService, emailService } = createServiceWith(student);

    await accountEmailService.sendPasswordResetLink(student.email);
    await accountEmailService.sendVerificationLink(student.email);

    const links = emailService.sendEmail.mock.calls.map(
      ([email]) => email.link,
    );
    expect(links).toEqual([
      '/reset-password#token=secret-token',
      '/verify-email#token=secret-token',
    ]);
  });

  it.each([
    ['an unknown email', null],
    ['a suspended account', { ...student, status: UserStatus.Suspended }],
  ])('sends nothing to %s', async (_name, user) => {
    const { accountEmailService, emailService } = createServiceWith(user);

    await accountEmailService.sendPasswordResetLink(student.email);
    await accountEmailService.sendVerificationLink(student.email);

    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('sends no verification link to a verified email', async () => {
    const { accountEmailService, emailService } = createServiceWith({
      ...student,
      isEmailVerified: true,
    });

    await accountEmailService.sendVerificationLink(student.email);

    expect(emailService.sendEmail).not.toHaveBeenCalled();
  });

  it('logs a failed email without the token', async () => {
    const logError = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { accountEmailService, emailService } = createServiceWith(student);
    emailService.sendEmail.mockRejectedValue(new Error('No connection'));

    await accountEmailService.sendPasswordResetLink(student.email);

    expect(logError).toHaveBeenCalledOnce();
    expect(JSON.stringify(logError.mock.calls)).not.toContain('secret-token');
  });
});
