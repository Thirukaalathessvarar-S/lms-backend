import { Mailer } from '@nestjs/mail';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configureApp.js';

export type SentEmail = { to: string; subject: string; text: string };

// The whole app with the settings of `main.ts`. Emails are only remembered.
export async function createTestApp() {
  const sentEmails: SentEmail[] = [];
  const mailer = { send: async (email: SentEmail) => sentEmails.push(email) };
  const testingModule = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .compile();
  const app = testingModule.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  return { app, sentEmails };
}
