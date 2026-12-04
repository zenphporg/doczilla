import type { PageData } from 'vitepress';

export interface Version {
  text: string;
  link: string;
}

export interface NavItem {
  text: string;
  link: string;
  target?: string;
  rel?: string;
}

export interface SidebarItem {
  text: string;
  link: string;
}

export interface SidebarGroup {
  text: string;
  items: SidebarItem[];
}

/**
 * A top-level sidebar entry: either a group of links, or a bare link.
 * sidebarBuilder.js copies nav.json through as-is and only prefixes `link` on
 * nested `items`, so both shapes can reach the theme.
 */
export type SidebarEntry = SidebarGroup | SidebarItem;

export interface SearchOptions {
  placeholder?: string;
  host?: string;
  apiKey?: string;
  indexName?: string;
}

export interface EditLink {
  text?: string;
  pattern?: string | ((page: PageData) => string);
}

/**
 * Shape of `themeConfig` in .vitepress/config.js, as consumed via `useData<ThemeConfig>()`.
 *
 * `editLink` and `githubUrl` are read by the theme but are not currently set in
 * config.js, so both are optional — the components already guard for absence.
 */
export interface ThemeConfig {
  logo: { light: string; dark: string };
  nav: NavItem[];
  /** Keyed by version path, e.g. "/2.0/". Generated into theme/data/sidebar.js. */
  sidebar: Record<string, SidebarEntry[]>;
  /** Generated into theme/data/versions.js from the directory names under src/. */
  versions: Version[];
  /** config.js always sets both; `version` falls back to 'main' when src/ has no version dirs. */
  defaults: {
    version: string;
    page: string;
  };
  copyright: string;
  gitlabUrl?: string;
  githubUrl?: string;
  twitterUrl?: string;
  editLink?: EditLink;
  search: {
    provider: 'local' | 'meilisearch';
    options: SearchOptions;
  };
}

/**
 * One heading section of a built page, as bin/scripts/scraper writes it to
 * dist/search/<version>.json and pushes it to Meilisearch.
 */
export interface SearchRecord {
  /** sha1(version, page URL, anchor): stable while the section exists, whatever its text. */
  id: string;
  /** sha1 of every other field: changes exactly when the indexed text does. */
  hash: string;
  /** The page's first path segment: '2.0', 'demo'. */
  version: string;
  /** Frontmatter `category`; '' when the page has none. */
  category: string;
  /** The page's h1. */
  title: string;
  /** [title, h2, h3] down to this section; [title] for the intro before the first h2. */
  hierarchy: string[];
  /** The heading's id attribute; '' for the intro. */
  anchor: string;
  /** The page URL as the site serves it, plus '#anchor' when there is one. */
  url: string;
  /** Prose, list items, table cells and container bodies, whitespace-collapsed. */
  content: string;
  /** Code block text, kept apart so it can rank lower. */
  code: string;
  /** Frontmatter `tags`. */
  tags: string[];
  level: 1 | 2 | 3;
}

/** A search result as the result list shows it, whichever engine found it. */
export interface SearchHit {
  id: string;
  url: string;
  version: string;
  /** Category › Page › Section, empty parts left out. */
  breadcrumb: string[];
  /** The section's own heading. */
  heading: string;
  /** A crop of the matched text, split into plain and highlighted runs. */
  snippet: SnippetPart[];
}

export interface SnippetPart {
  text: string;
  match: boolean;
}
