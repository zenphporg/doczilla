import type { SearchHit, SearchRecord, SnippetPart, ThemeConfig } from '@/types';

/**
 * Highlight delimiters for Meilisearch. Control characters, not `<mark>`, so the result is
 * split into parts and rendered as text: nothing from the index ever reaches v-html.
 */
export const MARK_START = '\u0002';
export const MARK_END = '\u0003';

/** Every version directory the site knows: the numbered versions and every sidebar root ('/demo/'). */
export const knownVersions = (theme: Pick<ThemeConfig, 'versions' | 'sidebar'>): string[] => [
  ...new Set([
    ...theme.versions.map((version) => version.text),
    ...Object.keys(theme.sidebar)
      .map((key) => key.split('/')[1])
      .filter((key) => key !== undefined && key !== ''),
  ]),
];

/**
 * The version a page belongs to: its first directory ('2.0/index.md' → '2.0') when that is a
 * version the site has, else the default. A 404 page's relativePath is whatever URL was asked
 * for ('1.0/gone.md' after 1.0 was dropped), so it is checked, not trusted.
 */
export const searchVersion = (relativePath: string, fallback: string, known?: string[]): string => {
  const parts = relativePath.split('/');
  const first = parts.length > 1 ? parts[0] : '';

  return first !== '' && (known === undefined || known.includes(first)) ? first : fallback;
};

/**
 * Words for the local index and its queries: split on whitespace (tabs included), punctuation
 * and symbols, so `x=width` and tab-indented `foo` are both findable.
 */
export const tokenize = (text: string): string[] => text.split(/[\s\p{P}\p{S}]+/u).filter((word) => word !== '');

/** Split Meilisearch's _formatted text at the MARK delimiters. */
export const splitMarked = (text: string): SnippetPart[] => {
  const parts: SnippetPart[] = [];
  const pattern = new RegExp(`${MARK_START}([^${MARK_END}]*)${MARK_END}`, 'g');
  let last = 0;

  for (const match of text.matchAll(pattern)) {
    if (match.index > last) {
      parts.push({ text: text.slice(last, match.index), match: false });
    }

    parts.push({ text: match[1], match: true });
    last = match.index + match[0].length;
  }

  if (last < text.length) {
    parts.push({ text: text.slice(last), match: false });
  }

  return parts;
};

const escape = (term: string) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Crop `text` to about `length` characters around the first of `terms`, and mark every
 * occurrence. Terms are the index terms MiniSearch reports as matched, so they match from a
 * word start; a prefix query's term ('kingf') marks the start of the word it found.
 */
export const highlight = (text: string, terms: string[], length = 160): SnippetPart[] => {
  const words = terms.filter((term) => term !== '').sort((a, b) => b.length - a.length);

  if (words.length === 0) {
    return text === ''
      ? []
      : [{ text: text.length > length ? `${text.slice(0, length).trimEnd()} …` : text, match: false }];
  }

  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.map(escape).join('|')})`, 'giu');
  const found = pattern.exec(text);
  const first = found?.index ?? 0;
  const last = first + (found?.[0].length ?? 0);

  pattern.lastIndex = 0;

  // Start about 30 characters before the first match, moved forward to a word start if one
  // is near; a long unbroken token before the match is cut mid-word rather than crop the match away.
  let start = first > 40 ? first - 30 : 0;

  if (start > 0) {
    const space = text.indexOf(' ', start);
    start = space !== -1 && space < first ? space + 1 : start;
  }

  // End at a word boundary, but never before the end of the match.
  let end = Math.min(text.length, Math.max(start + length, last));

  if (end < text.length) {
    const space = text.lastIndexOf(' ', end);
    end = space >= last ? space : end;
  }

  const crop = text.slice(start, end);
  const marked = crop.replace(pattern, (match) => `${MARK_START}${match}${MARK_END}`);
  const parts = splitMarked(marked);

  if (start > 0) {
    parts.unshift({ text: '… ', match: false });
  }

  if (end < text.length) {
    parts.push({ text: ' …', match: false });
  }

  return parts;
};

/** A record as the result list shows it. `snippet` comes from the engine that found it. */
export const toHit = (record: SearchRecord, snippet: SnippetPart[]): SearchHit => ({
  id: record.id,
  url: record.url,
  version: record.version,
  breadcrumb: [record.category, ...record.hierarchy.slice(0, -1)].filter((part) => part !== ''),
  heading: record.hierarchy[record.hierarchy.length - 1] ?? record.title,
  snippet,
});
