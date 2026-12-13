import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests. Point them at a TEST API (never production):
 *   E2E_API_URL=http://localhost:4200 npx playwright test
 * The web app is started on :5190 against that API. Chromium gets a fake camera and mic,
 * so real voice/video calls can be tested.
 */
export const API = process.env.E2E_API_URL ?? 'http://localhost:4200';

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: 'http://localhost:5190',
    permissions: ['camera', 'microphone'],
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npx vite --port 5190 --strictPort',
    url: 'http://localhost:5190',
    reuseExistingServer: true,
    env: { VITE_API_URL: API },
  },
  projects: [
    { name: 'api', testMatch: /(api|signalling)\.spec\.ts/ },
    { name: 'desktop', testMatch: /(ui|calls)\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 850 } } },
    { name: 'phone', testMatch: /ui\.spec\.ts/, use: { ...devices['Pixel 7'] } },
  ],
});
