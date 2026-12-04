import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';

// Tests run against the dev server, not `preview`, on purpose: Vue strips warnings
// from production builds, so a built site cannot surface the class of bug this
// suite exists to catch. Build breakage is a separate CI step.
//
// localhost is used rather than the ServBay domain so the suite never depends on a
// reverse proxy or a privately-signed certificate being trusted by the runner.
// E2E_MEILISEARCH=1 adds a run of search.spec.ts against a real Meilisearch: it pushes the
// fixture index to `doczilla_e2e` on SEARCH_HOST. Off by default so the suite needs no server.
const meilisearch = process.env.E2E_MEILISEARCH === '1';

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
  projects: [
    { name: 'chromium', testIgnore: /search\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    // search.spec.ts runs against the search fixture site (tests/e2e/support/search-site.ts):
    // built, scraped and served, because search only exists after a build.
    {
      name: 'search-local',
      testMatch: /search\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:4174' },
    },
    ...(meilisearch
      ? [
          {
            name: 'search-meilisearch',
            testMatch: /search\.spec\.ts/,
            use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:4175' },
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: 'bun run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'node ./tests/e2e/support/search-site.ts',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
