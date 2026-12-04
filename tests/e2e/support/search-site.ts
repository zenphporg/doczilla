// The site the search e2e tests run against: the search fixture pages, built through the real
// config and theme, scraped into an index, and served the way a static host serves them.
// Fixed content means fixed expectations: a word that only exists inside a ::: tip, a section
// heading, a second version.
//
// Always builds a local-search site on 4174. With E2E_MEILISEARCH=1 it also builds a
// Meilisearch site on 4175, pushing the fixture index to `doczilla_e2e` on SEARCH_HOST (needs
// ADMIN_KEY to push and SEARCH_KEY for the browser). Started by playwright.config.ts.
import 'dotenv/config';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vitepress';
import { byVersion, writeIndex } from '../../../bin/scripts/scraper/index.ts';
import { pushRecords } from '../../../bin/scripts/scraper/meili.ts';
import { fromDist } from '../../../bin/scripts/scraper/sources.ts';
import { serveStatic } from '../../support/static-server.ts';

export const LOCAL_PORT = 4174;
export const MEILI_PORT = 4175;
export const MEILI_INDEX = 'doczilla_e2e';

const root = fileURLToPath(new URL('../../unit/fixtures/search', import.meta.url));
const providers: ('local' | 'meilisearch')[] =
  process.env.E2E_MEILISEARCH === '1' ? ['local', 'meilisearch'] : ['local'];

const sites: { dir: string; port: number }[] = [];

for (const provider of providers) {
  const outDir = path.join(root, `.e2e-${provider}`);

  process.env.DOCZILLA_FIXTURE_SEARCH = provider;
  process.env.DOCZILLA_FIXTURE_INDEX = MEILI_INDEX;

  await rm(outDir, { recursive: true, force: true });
  await build(root, {
    onAfterConfigResolve: (siteConfig) => {
      siteConfig.outDir = outDir;
    },
  });

  const scraped = await fromDist(outDir);
  const versions = byVersion(scraped);

  await writeIndex(versions, path.join(outDir, 'search'));

  if (provider === 'meilisearch') {
    const { SEARCH_HOST, ADMIN_KEY, SEARCH_KEY } = process.env;

    if (!SEARCH_HOST || !ADMIN_KEY || !SEARCH_KEY) {
      throw new Error('E2E_MEILISEARCH=1 needs SEARCH_HOST, ADMIN_KEY and SEARCH_KEY in .env.');
    }

    await pushRecords([...versions.values()].flat(), { host: SEARCH_HOST, apiKey: ADMIN_KEY, indexName: MEILI_INDEX });
  }

  sites.push({ dir: outDir, port: provider === 'local' ? LOCAL_PORT : MEILI_PORT });
}

// Servers start only once every site is built, so Playwright's wait on the first port is a
// wait on all of them.
for (const site of [...sites].reverse()) {
  const { origin } = await serveStatic(site.dir, site.port);

  console.log(`search e2e site: ${origin} (${site.dir})`);
}
