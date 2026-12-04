// Push the scraped records to Meilisearch: settings from code, then only what changed.
//
// Each record's `id` names its section and `hash` its content (ids.ts), so a push lists the
// index's existing id+hash pairs, upserts records whose hash differs or that are new, and
// deletes ids the site no longer has. A rebuild with no content change sends no documents.
import { Meilisearch, type Index, type Settings, type Task } from 'meilisearch';
import type { SearchRecord } from '../../../.vitepress/theme/types.ts';
import { logWithColor } from '../logger.ts';

export interface MeiliTarget {
  host: string;
  apiKey: string;
  indexName: string;
}

export interface PushResult {
  added: number;
  updated: number;
  deleted: number;
  unchanged: number;
  settingsChanged: boolean;
}

/**
 * Searchable attributes are in rank order: the section's own heading path first. `attribute`
 * sits right behind `words`, so a heading match outranks a body match without letting a
 * one-word heading hit beat a section that matches every word of the query.
 */
export const SETTINGS = {
  searchableAttributes: ['hierarchy', 'title', 'tags', 'content', 'code'],
  filterableAttributes: ['version', 'tags'],
  sortableAttributes: [],
  rankingRules: ['words', 'attribute', 'typo', 'proximity', 'sort', 'exactness'],
} satisfies Settings;

const TIMEOUT = 120_000;

/** An Error whose `cause` chain may carry the transport-level `code`. */
type CausedError = Error & { cause?: unknown; code?: string };

const hasCode = (value: unknown): value is { code: string } =>
  typeof value === 'object' && value !== null && typeof (value as { code?: unknown }).code === 'string';

// Transport failures arrive wrapped: MeilisearchRequestError -> TypeError("fetch failed")
// -> Error carrying the real code. Walk the chain for the first code we find.
export const errorCode = (error: unknown): string | undefined => {
  for (let cause: unknown = (error as CausedError)?.cause; cause; cause = (cause as CausedError).cause) {
    if (hasCode(cause)) {
      return cause.code;
    }
  }

  return undefined;
};

/**
 * Judged on the transport code alone: the message carries the URL, and a host or index name
 * containing "cert" must not read as a TLS failure.
 */
export const isTlsFailure = (error: unknown): boolean => /CERT|ISSUER|SELF_SIGNED/.test(errorCode(error) ?? '');

export const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return String(error);
  }

  const code = errorCode(error);

  return code ? `${error.message} (${code})` : error.message;
};

// A private CA (e.g. ServBay) lives in the macOS keychain, which node does not always
// pick up. NODE_EXTRA_CA_CERTS is read unconditionally, so name the CA explicitly.
// Both root and intermediate are needed to build the full chain.
export const explainFailure = (error: unknown): string => {
  if (isTlsFailure(error)) {
    logWithColor(`This is a TLS trust failure, not an outage. Node ${process.version} could not`, 'yellow');
    logWithColor("verify the host's certificate chain. Trust the issuing CA explicitly:", 'yellow');
    logWithColor('  cat /Applications/ServBay/ssl/private/ServBay-Private-CA-ECC-{Root,Intermediate}.crt \\', 'yellow');
    logWithColor('    > ~/.servbay-user-ca.crt', 'yellow');
    logWithColor('  export NODE_EXTRA_CA_CERTS=~/.servbay-user-ca.crt', 'yellow');
    logWithColor('It must be exported before node starts; .env is read too late to help.', 'yellow');
  }

  return `Meilisearch push failed: ${describeError(error)}`;
};

const settled = (task: Task, what: string): Task => {
  if (task.status !== 'succeeded') {
    throw new Error(`${what} task #${task.uid} ${task.status}: ${task.error?.message ?? 'no error given'}`);
  }

  return task;
};

const sameList = (a: unknown, b: readonly string[], ordered: boolean): boolean => {
  if (!Array.isArray(a)) {
    return false;
  }

  const left = a.map(String);
  const right = [...b];

  return JSON.stringify(ordered ? left : left.sort()) === JSON.stringify(ordered ? right : right.sort());
};

const settingsMatch = (current: Settings): boolean =>
  sameList(current.searchableAttributes, SETTINGS.searchableAttributes, true) &&
  sameList(current.filterableAttributes, SETTINGS.filterableAttributes, false) &&
  sameList(current.sortableAttributes, SETTINGS.sortableAttributes, false) &&
  sameList(current.rankingRules, SETTINGS.rankingRules, true);

const ensureIndex = async (client: Meilisearch, uid: string): Promise<Index<SearchRecord>> => {
  try {
    await client.getIndex(uid);
  } catch (error) {
    if ((error as { cause?: { code?: string } }).cause?.code !== 'index_not_found') {
      throw error;
    }

    settled(await client.createIndex(uid, { primaryKey: 'id' }).waitTask({ timeout: TIMEOUT }), 'Create index');
  }

  return client.index<SearchRecord>(uid);
};

/** Every document's id and hash. Documents from before the scraper have no hash. */
const existing = async (index: Index<SearchRecord>): Promise<Map<string, { id: string | number; hash?: string }>> => {
  const found = new Map<string, { id: string | number; hash?: string }>();
  const limit = 1000;

  for (let offset = 0; ; offset += limit) {
    const page = await index.getDocuments<{ id: string | number; hash?: string }>({
      fields: ['id', 'hash'],
      limit,
      offset,
    });

    page.results.forEach((doc) => found.set(String(doc.id), doc));

    if (page.results.length < limit) {
      return found;
    }
  }
};

export const pushRecords = async (records: SearchRecord[], target: MeiliTarget): Promise<PushResult> => {
  const ids = new Set(records.map((record) => record.id));

  if (ids.size !== records.length) {
    throw new Error('Two records share an id: two sections of one page have the same anchor.');
  }

  const client = new Meilisearch({ host: target.host, apiKey: target.apiKey });
  const index = await ensureIndex(client, target.indexName);
  const settingsChanged = !settingsMatch(await index.getSettings());

  if (settingsChanged) {
    settled(await index.updateSettings(SETTINGS).waitTask({ timeout: TIMEOUT }), 'Settings');
  }

  const current = await existing(index);
  const upserts = records.filter((record) => current.get(record.id)?.hash !== record.hash);
  const gone = [...current.entries()].filter(([key]) => !ids.has(key)).map(([, doc]) => doc.id);

  if (upserts.length > 0) {
    settled(await index.addDocuments(upserts, { primaryKey: 'id' }).waitTask({ timeout: TIMEOUT }), 'Document upsert');
  }

  if (gone.length > 0) {
    settled(await index.deleteDocuments(gone as string[]).waitTask({ timeout: TIMEOUT }), 'Document delete');
  }

  const added = upserts.filter((record) => !current.has(record.id)).length;

  return {
    added,
    updated: upserts.length - added,
    deleted: gone.length,
    unchanged: records.length - upserts.length,
    settingsChanged,
  };
};
