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

/** One section of a page, as emitted by bin/scripts/searchBuilder.js into search.json. */
export interface SearchRecord {
  id: number;
  title: string;
  category: string;
  version: string;
  header: string;
  slug: string;
  content: string;
  url: string;
}

/** Search hits grouped for display: version → category → sections. */
export interface SearchCategoryGroup {
  category: string;
  items: SearchRecord[];
}

export interface SearchVersionGroup {
  version: string;
  categories: SearchCategoryGroup[];
}
