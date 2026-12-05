import { fileURLToPath, URL } from 'url';
import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./.vitepress/theme/', import.meta.url)),
      composable: fileURLToPath(new URL('./.vitepress/theme/composables/index.ts', import.meta.url)),
    },
  },
  build: {
    // Each docs page is its own chunk, loaded only for that page; a long page full of highlighted
    // code passes Vite's 500 kB default without being a bundling problem.
    chunkSizeWarningLimit: 1000,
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
