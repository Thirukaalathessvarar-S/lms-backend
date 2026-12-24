import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Each file starts the whole app, and the first query may wake the database
    hookTimeout: 60_000,
    testTimeout: 30_000,
    env: {
      // These tests write to the database, so they never use `.env.local`,
      // which points to production
      ENV_FILE: '.env.dev.local',
      // Without a mail account no email leaves the computer
      MAIL_USER: '',
      MAIL_PASS: '',
    },
  },
});
