// Serves the scraped search index to the dev server.
//
// The index is written into the build output (<outDir>/search/<version>.json) by the scraper,
// which reads built HTML, so the dev server has nothing to scrape. In dev, local search reads
// the index from the last `bun run build` instead.
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/** The part of VitePress's SiteConfig its plugin hangs on the resolved vite config. */
interface VitePressHandle {
  outDir: string;
  site: { base: string };
}

export const searchIndexDevServer = (): Plugin => {
  let dir = '';
  let prefix = '/search/';

  return {
    name: 'doczilla:search-index',
    apply: 'serve',
    configResolved(config) {
      const vitepress = (config as { vitepress?: VitePressHandle }).vitepress;

      if (vitepress) {
        dir = path.join(vitepress.outDir, 'search');
        prefix = `${vitepress.site.base}search/`;
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];

        if (dir === '' || !url.startsWith(prefix) || !url.endsWith('.json')) {
          next();
          return;
        }

        const file = path.join(dir, path.basename(url));

        res.setHeader('content-type', 'application/json');

        if (!fs.existsSync(file)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: `No search index at ${file}. Run \`bun run build\` first.` }));
          return;
        }

        fs.createReadStream(file).pipe(res);
      });
    },
  };
};
