import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserToken } from '../src/auth/entity/userToken.entity.js';
import { Notification } from '../src/notification/entity/notification.entity.js';
import { User } from '../src/user/entity/user.entity.js';
import { createTestApp, type SentEmail } from './createTestApp.js';

const password = 'old-password';
const newPassword = 'new-password';
const runId = Date.now().toString(36);

describe('Accounts (e2e)', () => {
  let app: NestExpressApplication;
  let sentEmails: SentEmail[];
  let dataSource: DataSource;
  const userIds: string[] = [];

  beforeAll(async () => {
    ({ app, sentEmails } = await createTestApp());
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    for (const userId of userIds) {
      await dataSource.getRepository(Notification).delete({ userId });
      await dataSource.getRepository(User).delete(userId);
    }
    await app.close();
  });

  function post(path: string, body: object) {
    return request(app.getHttpServer()).post(path).send(body);
  }

  async function register(name: string): Promise<string> {
    const email = `${name}.${runId}@example.com`;
    const response = await post('/auth/register', {
      firstName: 'Asha',
      lastName: 'Rao',
      email,
      password,
    });
    userIds.push(response.body.data.id);

    return email;
  }

  // The email is sent in the background, after the answer
  function waitForToken(email: string, subject: string): Promise<string> {
    return vi.waitFor(
      () => {
        const sentEmail = sentEmails.findLast(
          (sent) => sent.to === email && sent.subject === subject,
        );
        const token = sentEmail?.text.match(/#token=([\w-]+)/)?.[1];
        if (!token) {
          throw new Error(`No "${subject}" email arrived`);
        }

        return token;
      },
      { timeout: 15_000, interval: 100 },
    );
  }

  it('resets a password once, and ends the old logins', async () => {
    const email = await register('reset');
    const login = await post('/auth/login', { email, password });
    const oldToken = login.body.data.accessToken;
    await post('/auth/forgot-password', { email });
    const token = await waitForToken(email, 'Choose a new password');
    // A login from the same second as the change stays valid
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const reset = await post('/auth/reset-password', { token, newPassword });
    const secondReset = await post('/auth/reset-password', {
      token,
      newPassword,
    });
    const profile = await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', `Bearer ${oldToken}`);
    const oldLogin = await post('/auth/login', { email, password });
    const newLogin = await post('/auth/login', {
      email,
      password: newPassword,
    });
    const newProfile = await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', `Bearer ${newLogin.body.data.accessToken}`);

    expect(reset.body).toEqual({
      success: true,
      statusCode: 200,
      message: 'password changed',
    });
    expect(secondReset.status).toBe(400);
    expect(profile.status).toBe(401);
    expect(oldLogin.status).toBe(401);
    expect(newProfile.status).toBe(200);
  });

  it('refuses an expired token, and one that a newer token replaced', async () => {
    const email = await register('expired');
    await post('/auth/forgot-password', { email });
    const firstToken = await waitForToken(email, 'Choose a new password');
    sentEmails.length = 0;
    await post('/auth/forgot-password', { email });
    const secondToken = await waitForToken(email, 'Choose a new password');

    const replaced = await post('/auth/reset-password', {
      token: firstToken,
      newPassword,
    });
    await dataSource
      .getRepository(UserToken)
      .update({ userId: userIds.at(-1) }, { expiresAt: new Date(0) });
    const expired = await post('/auth/reset-password', {
      token: secondToken,
      newPassword,
    });

    expect(replaced.status).toBe(400);
    expect(expired.status).toBe(400);
  });

  it('answers the same for a known and an unknown email', async () => {
    const email = await register('known');

    const known = await post('/auth/forgot-password', { email });
    const unknown = await post('/auth/forgot-password', {
      email: `nobody.${runId}@example.com`,
    });

    expect(known.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
  });

  it('lets a student enroll only after verifying the email', async () => {
    const email = await register('verify');
    const login = await post('/auth/login', { email, password });
    const enroll = () =>
      post('/enrollments', {
        courseId: '00000000-0000-4000-8000-000000000000',
      }).set('Authorization', `Bearer ${login.body.data.accessToken}`);

    const beforeVerifying = await enroll();
    const token = await waitForToken(email, 'Confirm your email');
    const wrongUse = await post('/auth/reset-password', { token, newPassword });
    const verified = await post('/auth/verify-email', { token });
    const secondUse = await post('/auth/verify-email', { token });
    const afterVerifying = await enroll();

    expect(beforeVerifying.status).toBe(403);
    expect(wrongUse.status).toBe(400);
    expect(verified.status).toBe(200);
    expect(secondUse.status).toBe(400);
    // The course does not exist, but the email is no longer the problem
    expect(afterVerifying.status).toBe(404);
  });

  it('stops the sixth login in a minute for one email, not for others', async () => {
    const wrongLogin = (name: string) =>
      post('/auth/login', { email: `${name}.${runId}@example.com`, password });

    const statuses: number[] = [];
    for (let count = 0; count < 5; count += 1) {
      const response = await wrongLogin('guess');
      statuses.push(response.status);
    }
    const sixth = await wrongLogin(' GUESS');
    const otherEmail = await wrongLogin('other');

    expect(statuses).toEqual([401, 401, 401, 401, 401]);
    expect(sixth.status).toBe(429);
    expect(sixth.body).toEqual({
      message: 'Too many requests. Please try again later',
      error: 'Too Many Requests',
      statusCode: 429,
    });
    expect(Number(sixth.headers['retry-after'])).toBeGreaterThan(0);
    expect(otherEmail.status).toBe(401);
  });

  it('sends at most three reset links an hour to one email', async () => {
    const email = `often.${runId}@example.com`;
    const statuses: number[] = [];
    for (let count = 0; count < 4; count += 1) {
      const response = await post('/auth/forgot-password', { email });
      statuses.push(response.status);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
  });
});
