// `bun run scrape`: read the built site, write dist/search/<version>.json, push to Meilisearch.
//
// Every failure throws, and tasks.ts turns a throw into a non-zero exit, so a broken index
// fails `bun run build` (this runs as its postbuild) instead of shipping.
import 'dotenv/config';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { SearchRecord } from '../../../.vitepress/theme/types.ts';
import { logWithColor } from '../logger.ts';
import { explainFailure, pushRecords } from './meili.ts';
import { fromDist, fromUrl, OUTPUT_DIRS, type ScrapeResult } from './sources.ts';

export interface ScrapeOptions {
  /** A built site to read. Defaults to ./dist when no url is given. */
  dist?: string;
  /** A running site to crawl instead: a preview or the deployed site. */
  url?: string;
  /** Where to write <version>.json. Defaults to <dist>/search; a crawl writes nothing unless given. */
  out?: string;
  /** Push to Meilisearch when SEARCH_TYPE is meilisearch. */
  push: boolean;
}

const LIST_LIMIT = 20;

const report = (title: string, lines: string[]) => {
  if (lines.length === 0) {
    return;
  }

  logWithColor(`${title} (${lines.length}):`, 'yellow');
  lines.slice(0, LIST_LIMIT).forEach((line) => logWithColor(`  ${line}`, 'yellow'));

  if (lines.length > LIST_LIMIT) {
    logWithColor(`  … and ${lines.length - LIST_LIMIT} more`, 'yellow');
  }
};

/** Records grouped by version, in page then document order. */
export const byVersion = (result: ScrapeResult): Map<string, SearchRecord[]> => {
  const versions = new Map<string, SearchRecord[]>();

  for (const page of result.pages) {
    if (page.indexed) {
      versions.set(page.version, [...(versions.get(page.version) ?? []), ...page.records]);
    }
  }

  return new Map([...versions.entries()].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })));
};

/**
 * <out>/<version>.json for each version, plus versions.json listing them. Stale .json files
 * directly in <out> are removed; nothing else there is touched, so --out can name any folder.
 */
export const writeIndex = async (versions: Map<string, SearchRecord[]>, out: string) => {
  await fs.mkdir(out, { recursive: true });

  for (const entry of await fs.readdir(out, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.json')) {
      await fs.rm(path.join(out, entry.name));
    }
  }

  for (const [version, records] of versions) {
    await fs.writeFile(path.join(out, `${version}.json`), JSON.stringify(records));
  }

  await fs.writeFile(path.join(out, 'versions.json'), JSON.stringify([...versions.keys()]));
};

export const scrape = async (options: ScrapeOptions) => {
  const dist = options.dist ?? (process.env.DOCZILLA_OUT_DIR || './dist');
  const source = options.url ?? dist;
  const result = options.url ? await fromUrl(options.url) : await fromDist(dist);
  const clash = result.pages.find((page) => page.indexed && OUTPUT_DIRS.includes(page.version));

  if (clash) {
    throw new Error(
      `${clash.url}: a docs folder named "${clash.version}" collides with the build's own ${clash.version}/ ` +
        'output (the bundle or the search index). Rename the folder.'
    );
  }
  const versions = byVersion(result);
  const records = [...versions.values()].flat();

  if (records.length === 0) {
    throw new Error(`Read ${result.pages.length} page(s) from ${source} and none had content to index.`);
  }

  const summary = [...versions.entries()].map(([version, list]) => `${version}: ${list.length}`).join(', ');

  logWithColor(`Scraped ${records.length} sections from ${source} (${summary}).`, 'green');
  report(
    'Links to pages that do not exist',
    result.deadLinks.map((dead) => `${dead.from} → ${dead.to}`)
  );
  report('Pages nothing links to', result.orphans);

  const out = options.out ?? (options.url ? undefined : path.join(dist, 'search'));

  if (out) {
    await writeIndex(versions, out);
    logWithColor(`Wrote ${versions.size} index file(s) to ${out}.`, 'green');
  }

  if (!options.push) {
    return;
  }

  if (process.env.SEARCH_TYPE !== 'meilisearch') {
    logWithColor('SEARCH_TYPE is not meilisearch: nothing to push.', 'blue');
    return;
  }

  const { SEARCH_HOST, ADMIN_KEY, INDEX_NAME } = process.env;

  if (!SEARCH_HOST || !ADMIN_KEY || !INDEX_NAME) {
    throw new Error('SEARCH_TYPE is meilisearch, so SEARCH_HOST, ADMIN_KEY and INDEX_NAME must all be set in .env.');
  }

  let pushed;

  try {
    pushed = await pushRecords(records, { host: SEARCH_HOST, apiKey: ADMIN_KEY, indexName: INDEX_NAME });
  } catch (error) {
    throw new Error(explainFailure(error), { cause: error });
  }

  logWithColor(
    `Meilisearch ${INDEX_NAME}: ${pushed.added} added, ${pushed.updated} updated, ${pushed.deleted} deleted, ` +
      `${pushed.unchanged} unchanged${pushed.settingsChanged ? ', settings updated' : ''}.`,
    'green'
  );
};
