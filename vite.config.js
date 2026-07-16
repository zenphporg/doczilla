import { fileURLToPath, URL } from 'url';
import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./.vitepress/theme/', import.meta.url)),
      composable: fileURLToPath(new URL('./.vitepress/theme/composables/index.ts', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['meilisearch', 'crypto'],
  },
  server: {
    host: 'localhost',
    allowedHosts: ['doczilla.test'],
    fs: {
      // for when developing with locally linked theme
      //allow: ['../..'],
    },
  },
});
