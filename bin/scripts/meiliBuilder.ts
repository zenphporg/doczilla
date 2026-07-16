import fs from 'fs';
import siteConfig from '../../.vitepress/config.js';
import { Meilisearch } from 'meilisearch';
import { logWithColor } from './logger.ts';

/** An Error whose `cause` chain may carry the transport-level `code`. */
type CausedError = Error & { cause?: unknown; code?: string };

const hasCode = (value: unknown): value is { code: string } =>
  typeof value === 'object' && value !== null && typeof (value as { code?: unknown }).code === 'string';

// Transport failures arrive wrapped: MeilisearchRequestError -> TypeError("fetch failed")
// -> Error carrying the real code. Walk the chain for the first code we find.
const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return String(error);
  }

  for (let cause: unknown = (error as CausedError).cause; cause; cause = (cause as CausedError).cause) {
    if (hasCode(cause)) {
      return `${error.message} (${cause.code})`;
    }
  }

  return error.message;
};

// A private CA (e.g. ServBay) lives in the macOS keychain, which node does not always
// pick up. NODE_EXTRA_CA_CERTS is read unconditionally, so name the CA explicitly.
// Both root and intermediate are needed to build the full chain.
const reportFailure = (action: string, error: unknown) => {
  const described = describeError(error);

  logWithColor(`Meilisearch ${action} failed: ${described}`, 'red');

  if (/CERT|ISSUER|SELF_SIGNED/i.test(described)) {
    logWithColor(`This is a TLS trust failure, not an outage. Node ${process.version} could not`, 'yellow');
    logWithColor("verify the host's certificate chain. Trust the issuing CA explicitly:", 'yellow');
    logWithColor('  cat /Applications/ServBay/ssl/private/ServBay-Private-CA-ECC-{Root,Intermediate}.crt \\', 'yellow');
    logWithColor('    > ~/.servbay-user-ca.crt', 'yellow');
    logWithColor('  export NODE_EXTRA_CA_CERTS=~/.servbay-user-ca.crt', 'yellow');
    logWithColor('It must be exported before node starts; .env is read too late to help.', 'yellow');
  }

  logWithColor('The search index was written to disk but not pushed.', 'yellow');
};

async function indexSearchData() {
  if (siteConfig.themeConfig?.search.provider !== 'meilisearch') {
    return;
  }

  const { SEARCH_HOST, ADMIN_KEY, INDEX_NAME } = process.env;

  if (!SEARCH_HOST || !ADMIN_KEY || !INDEX_NAME) {
    logWithColor('Meilisearch push skipped: SEARCH_HOST, ADMIN_KEY and INDEX_NAME must all be set.', 'red');
    logWithColor('The search index was written to disk but not pushed.', 'yellow');
    return;
  }

  const client = new Meilisearch({ host: SEARCH_HOST, apiKey: ADMIN_KEY });

  try {
    const index = client.index(INDEX_NAME);
    const data = JSON.parse(fs.readFileSync('.vitepress/theme/data/search.json', 'utf8'));

    try {
      const response = await index.deleteAllDocuments();
      logWithColor(`Task #${response.taskUid} has been ${response.status}.`, 'green');
    } catch (delError) {
      reportFailure('delete', delError);
      return;
    }

    const response = await index.addDocuments(data);
    logWithColor(`Task #${response.taskUid} has been ${response.status}.`, 'green');
  } catch (error) {
    reportFailure('index', error);
  }
}

export { indexSearchData };
