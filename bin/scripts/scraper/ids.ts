// Record identity.
//
// `id` names a section: the same version, page and anchor always give the same id, however the
// text changes. That is what lets the Meilisearch push update in place instead of wiping.
// `hash` covers everything indexed, so it changes exactly when the record would.
import { createHash } from 'node:crypto';
import type { SearchRecord } from '../../../.vitepress/theme/types.ts';

const sha1 = (value: string, length: number): string => createHash('sha1').update(value).digest('hex').slice(0, length);

/** The page URL is taken without its hash; the anchor is what tells sections apart. */
export const recordId = (version: string, url: string, anchor: string): string =>
  sha1([version, url.split('#')[0], anchor].join('\u0000'), 20);

/** Every field but the two this function and recordId produce. Key order does not matter. */
export const recordHash = (record: Omit<SearchRecord, 'id' | 'hash'>): string => {
  const fields = Object.keys(record)
    .sort()
    .map((key) => [key, record[key as keyof typeof record]]);

  return sha1(JSON.stringify(fields), 16);
};
