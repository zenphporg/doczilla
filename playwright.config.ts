import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';

// Tests run against the dev server, not `preview`, on purpose: Vue strips warnings
// from production builds, so a built site cannot surface the class of bug this
// suite exists to catch. Build breakage is a separate CI step.
//
// localhost is used rather than the ServBay domain so the suite never depends on a
// reverse proxy or a privately-signed certificate being trusted by the runner.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'bun run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
