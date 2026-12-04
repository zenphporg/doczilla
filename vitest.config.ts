import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

// Unit tests only, with the site's own aliases (@, composable). The Playwright suite
// under tests/e2e has its own runner and config; keeping the include narrow stops
// either runner picking up the other's files.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['tests/unit/**/*.test.ts'],
      environment: 'node',
    },
  })
);
