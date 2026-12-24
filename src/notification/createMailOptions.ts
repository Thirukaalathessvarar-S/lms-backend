import { ConfigService } from '@nestjs/config';
import {
  LogMailTransport,
  type MailModuleOptions,
  SmtpTransport,
} from '@nestjs/mail';

const GMAIL_HOST = 'smtp.gmail.com';
const GMAIL_PORT = 587;
const LOCAL_SENDER = 'lms@localhost';

// Without a mail account the emails are only written to the log
export function createMailOptions(
  configService: ConfigService,
): MailModuleOptions {
  const user = configService.get<string>('MAIL_USER');
  const pass = configService.get<string>('MAIL_PASS');
  // `EmailService` counts the attempts and tries again later
  const retry = false;
  if (!user || !pass) {
    // The body can hold a password reset link, which must not be logged
    const transport = new LogMailTransport({ body: false });

    return { transport, from: LOCAL_SENDER, retry };
  }

  return {
    transport: new SmtpTransport({
      host: GMAIL_HOST,
      port: GMAIL_PORT,
      startTls: 'required',
      auth: { user, pass },
    }),
    from: user,
    retry,
  };
}
