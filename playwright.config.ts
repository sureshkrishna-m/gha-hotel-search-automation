import { defineConfig, devices } from '@playwright/test';
import { environment } from './config/environment';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: environment.testTimeoutMs,
  expect: {
    timeout: environment.expectTimeoutMs,
  },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: environment.baseUrl,
    headless: environment.headless,
    launchOptions: {
      slowMo: environment.slowMoMs,
      args: [
        '--deny-permission-prompts',
        '--disable-notifications',
        '--disable-features=FedCm',
        '--no-first-run',
        '--no-default-browser-check',
      ],
    },
    viewport: { width: 1440, height: 900 },
    actionTimeout: environment.actionTimeoutMs,
    navigationTimeout: environment.navigationTimeoutMs,
    screenshot: 'on',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
});
