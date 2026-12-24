import { Injectable, Logger } from '@nestjs/common';
import { EmailService } from '../notification/email.service.js';
import { User, UserStatus } from '../user/entity/user.entity.js';
import { UserService } from '../user/user.service.js';
import { UserTokenType } from './entity/userToken.entity.js';
import { UserTokenService } from './userToken.service.js';

// These emails do not go through the notifications table: their link holds a
// token, and the table would keep it.
//
// The two methods never fail and nobody waits for them. The answer to the
// visitor is then the same, and as fast, whether the account exists or not.
@Injectable()
export class AccountEmailService {
  private readonly logger = new Logger(AccountEmailService.name);

  constructor(
    private readonly userService: UserService,
    private readonly userTokenService: UserTokenService,
    private readonly emailService: EmailService,
  ) {}

  async sendPasswordResetLink(email: string): Promise<void> {
    try {
      const user = await this.userService.findUserByEmail(email);
      if (user?.status === UserStatus.Active) {
        await this.sendPasswordReset(user);
      }
    } catch (error) {
      this.logFailure('password reset', error);
    }
  }

  async sendVerificationLink(email: string): Promise<void> {
    try {
      const user = await this.userService.findUserByEmail(email);
      if (user?.status === UserStatus.Active && !user.isEmailVerified) {
        await this.sendVerification(user);
      }
    } catch (error) {
      this.logFailure('verification', error);
    }
  }

  private async sendPasswordReset(user: User): Promise<void> {
    const token = await this.userTokenService.createToken(
      user.id,
      UserTokenType.PasswordReset,
    );

    await this.emailService.sendEmail({
      to: user.email,
      title: 'Choose a new password',
      body: 'Open this link within 30 minutes to choose a new password. If you did not ask for it, ignore this email.',
      link: `/reset-password#token=${token}`,
    });
  }

  private async sendVerification(user: User): Promise<void> {
    const token = await this.userTokenService.createToken(
      user.id,
      UserTokenType.EmailVerification,
    );

    await this.emailService.sendEmail({
      to: user.email,
      title: 'Confirm your email',
      body: 'Open this link within 24 hours to confirm your email. You can then join courses.',
      // After the # the token stays in the browser and reaches no server log
      link: `/verify-email#token=${token}`,
    });
  }

  private logFailure(emailName: string, error: unknown): void {
    const reason = error instanceof Error ? error.message : String(error);
    this.logger.error(`Could not send a ${emailName} email: ${reason}`);
  }
}
