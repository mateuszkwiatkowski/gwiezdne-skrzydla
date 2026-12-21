import { defineConfig, devices } from '@playwright/test';

// Uses the locally cached Chrome for Testing if present (offline friendly); otherwise Playwright's default.
const localChrome = process.env.PW_CHROME;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    launchOptions: {
      executablePath: localChrome,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
    },
    screenshot: 'only-on-failure',
    // The tests read Polish labels; the game picks its language from the browser's.
    locale: 'pl-PL',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 180_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // Firefox on the Mac is where clicks once went missing: run the button tests there too.
    {
      name: 'firefox',
      testMatch: ['buttons.spec.ts', 'game.spec.ts'],
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 }, launchOptions: {} },
    },
    {
      name: 'ipad-pro-11',
      use: { viewport: { width: 1194, height: 834 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: devices['iPad Pro 11 landscape'].userAgent },
    },
    {
      name: 'ipad-pro-13',
      use: { viewport: { width: 1366, height: 1024 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: devices['iPad Pro 11 landscape'].userAgent },
    },
  ],
});
