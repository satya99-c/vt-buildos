import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const systemChrome = '/usr/bin/google-chrome';
const useSystemChrome = !process.env.CI && fs.existsSync(systemChrome);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    ...(useSystemChrome
      ? { launchOptions: { executablePath: systemChrome, args: ['--no-sandbox'] } }
      : {}),
  },
  webServer: {
    command: 'npx vite preview --port 4173 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
