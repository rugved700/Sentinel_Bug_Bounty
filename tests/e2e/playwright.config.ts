import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.WEB_BASE_URL ?? 'http://localhost:3000',
    channel: process.env.CI ? undefined : (process.env.PLAYWRIGHT_CHANNEL ?? 'chrome'),
    trace: 'on-first-retry',
  },
});
