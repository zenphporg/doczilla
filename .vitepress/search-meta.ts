// The page's frontmatter, carried into the built HTML for the search scraper.
//
// The scraper reads rendered pages, and title/category/tags are not part of what a page
// renders. config.ts's transformHead adds them here as DocSearch-convention meta tags, so the
// scraper (and any third-party crawler) can read them from the <head>.
import type { HeadConfig } from 'vitepress';

/** Frontmatter `tags`, as authors write them: a YAML list, or one comma-separated string. */
export const normaliseTags = (raw: unknown): string[] => {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',') : [];
  const tags = list
    .filter((tag) => typeof tag === 'string' || typeof tag === 'number')
    .map((tag) => String(tag).trim().replace(/,+$/, '').trim())
    .filter((tag) => tag !== '');

  return [...new Set(tags)];
};

/** The first directory of a page's source path ('2.0/index.md' → '2.0'); '' at the root. */
export const pageVersion = (relativePath: string): string => {
  const parts = relativePath.split('/');

  return parts.length > 1 ? parts[0] : '';
};

/**
 * Pages kept out of the index: `search: false` in frontmatter, and the docs repo's
 * readme.md, which is the repository's own README rather than a page of the docs.
 */
export const isSearchable = (relativePath: string, frontmatter: Record<string, unknown>): boolean =>
  frontmatter.search !== false && !/(^|\/)readme\.md$/i.test(relativePath);

export const searchMeta = (relativePath: string, frontmatter: Record<string, unknown>): HeadConfig[] => {
  const head: HeadConfig[] = [];
  const version = pageVersion(relativePath);

  if (!isSearchable(relativePath, frontmatter)) {
    head.push(['meta', { name: 'docsearch:index', content: 'false' }]);
  }

  if (version !== '') {
    head.push(['meta', { name: 'docsearch:version', content: version }]);
  }

  if (typeof frontmatter.category === 'string' && frontmatter.category.trim() !== '') {
    head.push(['meta', { name: 'docsearch:category', content: frontmatter.category.trim() }]);
  }

  for (const tag of normaliseTags(frontmatter.tags)) {
    head.push(['meta', { name: 'docsearch:tags', content: tag }]);
  }

  return head;
};
