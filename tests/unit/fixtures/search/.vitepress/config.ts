// The fixture site: the real Doczilla config and theme, pointed at the fixture pages.
// build.ts renders it so the scraper's tests read HTML exactly as the site produces it.
//
// Everything the real config takes from the machine is pinned here, so the committed
// HTML is the same on every machine: the search settings come from .env, and the
// versions and sidebar from the docs pulled into src/. None of them may leak in.
import { fileURLToPath } from 'node:url';
import site from '../../../../../.vitepress/config.ts';

export default {
  ...site,
  srcDir: './src',
  outDir: './.build',
  cacheDir: './.vitepress/cache',
  themeConfig: {
    ...site.themeConfig,
    // 8.x is a version named by its major only; 9.0 stays the default as the newer one.
    versions: [
      { text: '9.0', link: '/9.0/' },
      { text: '8.x', link: '/8.x/' },
    ],
    defaults: { version: '9.0', page: '/' },
    // no-sections is left out on purpose: it is the page only a crawl of the files finds.
    sidebar: {
      '/9.0/': [
        {
          text: 'Fixtures',
          items: [
            { text: 'Home', link: '/9.0/' },
            { text: 'Containers', link: '/9.0/containers' },
            { text: 'Code', link: '/9.0/code' },
            { text: 'Components', link: '/9.0/components' },
            { text: 'Readme', link: '/9.0/readme' },
          ],
        },
      ],
      '/8.x/': [{ text: 'Major', items: [{ text: 'Major home', link: '/8.x/' }] }],
      '/demo/': [{ text: 'Demo', items: [{ text: 'Demo home', link: '/demo/' }] }],
    },
    // Always local for the committed HTML. The search e2e site (tests/e2e/support/search-site.ts)
    // also builds a Meilisearch variant, and only it sets DOCZILLA_FIXTURE_SEARCH.
    search:
      process.env.DOCZILLA_FIXTURE_SEARCH === 'meilisearch'
        ? {
            provider: 'meilisearch',
            options: {
              placeholder: 'Search ...',
              host: process.env.SEARCH_HOST,
              apiKey: process.env.SEARCH_KEY,
              indexName: process.env.DOCZILLA_FIXTURE_INDEX,
            },
          }
        : { provider: 'local', options: { placeholder: 'Search ...' } },
  },
  vite: {
    ...site.vite,
    // The theme imports assets such as /logo.svg from the real site's public dir.
    publicDir: fileURLToPath(new URL('../../../../../src/public', import.meta.url)),
  },
};
