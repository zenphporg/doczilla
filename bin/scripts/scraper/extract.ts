// Built page HTML → one search record per heading section.
//
// Reads what readers see: the theme's `.content` element (the <Content /> wrapper in
// Doc/Page.vue), after the markdown pipeline, containers, code groups and Vue components have
// all rendered. Frontmatter arrives through the docsearch:* meta tags (see .vitepress/search-meta.ts).
import { parse, HTMLElement, NodeType, type Node } from 'node-html-parser';
import type { SearchRecord } from '../../../.vitepress/theme/types.ts';
import { recordHash, recordId } from './ids.ts';

/** The parts of VitePress's __VP_SITE_DATA__ the scraper needs. */
export interface SiteData {
  base: string;
  cleanUrls: boolean;
  sidebar: Record<string, unknown>;
}

export interface ExtractedPage {
  /** False for pages that are not docs (home, maintenance, 404) or that opted out of search. */
  indexed: boolean;
  version: string;
  records: SearchRecord[];
  /** Every href on the page, as written. The sources resolve and check them. */
  links: string[];
}

/** Elements that are chrome around the text, not the text. */
const DROP = [
  'script',
  'style',
  'nav.table-of-contents',
  '.header-anchor',
  'button.copy',
  'span.lang',
  '.line-numbers-wrapper',
  '.vp-code-group > .tabs',
];

/** Container titles that only name the container's type; custom titles are kept. */
const DEFAULT_TITLES = new Set(['TIP', 'WARNING', 'DANGER', 'INFO', 'NOTE', 'IMPORTANT', 'CAUTION', 'DETAILS']);

/** Elements whose edges are word boundaries. Inline elements (a, code, em) join their text. */
const BLOCK = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'BR', 'DD', 'DETAILS', 'DIV', 'DL', 'DT', 'FIGCAPTION',
  'FIGURE', 'FOOTER', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'OL', 'P', 'SECTION', 'SUMMARY',
  'TABLE', 'TBODY', 'TD', 'TFOOT', 'TH', 'THEAD', 'TR', 'UL',
]); // prettier-ignore

/** Collapse whitespace, and drop the zero-width spaces VitePress puts in header anchors. */
export const clean = (text: string): string => text.replace(/[​­]/g, '').replace(/\s+/g, ' ').trim();

/** Read window.__VP_SITE_DATA__ out of a built page: base, cleanUrls and the sidebar. */
export const readSiteData = (html: string): SiteData | null => {
  const match = html.match(/__VP_SITE_DATA__\s*=\s*JSON\.parse\(("(?:[^"\\]|\\.)*")\)/);

  if (!match) {
    return null;
  }

  const site = JSON.parse(JSON.parse(match[1]) as string) as {
    base?: string;
    cleanUrls?: boolean;
    themeConfig?: { sidebar?: Record<string, unknown> };
  };

  return {
    base: site.base ?? '/',
    cleanUrls: site.cleanUrls ?? false,
    sidebar: site.themeConfig?.sidebar ?? {},
  };
};

const metas = (root: HTMLElement, name: string): string[] =>
  root
    .querySelectorAll(`meta[name="${name}"]`)
    .map((meta) => (meta.getAttribute('content') ?? '').trim())
    .filter((value) => value !== '');

/** The text of a code block, one line per `.line`, without line numbers or the copy button. */
const codeText = (pre: HTMLElement): string => {
  const lines = pre.querySelectorAll('.line');
  const text = lines.length > 0 ? lines.map((line) => line.text).join('\n') : pre.text;

  return text.replace(/​/g, '').trim();
};

interface Section {
  level: 1 | 2 | 3;
  anchor: string;
  hierarchy: string[];
  prose: string[];
  code: string[];
}

/** The first path segment under the site's base: '/docs/2.0/x' with base '/docs/' → '2.0'. */
export const versionFromUrl = (url: string, base: string): string => {
  const path = url.startsWith(base) ? url.slice(base.length) : url.replace(/^\//, '');
  const parts = path.split('/');

  return parts.length > 1 ? parts[0] : '';
};

/**
 * @param html the page as served
 * @param url  the page's URL path as the site serves it, without a hash ('/2.0/ui-helpers')
 */
export const extractPage = (html: string, url: string, base = '/'): ExtractedPage => {
  const root = parse(html, { comment: false, blockTextElements: { script: true, style: true } });
  const links = root
    .querySelectorAll('a[href]')
    .map((a) => a.getAttribute('href') ?? '')
    .filter((href) => href !== '');
  const version = metas(root, 'docsearch:version')[0] ?? versionFromUrl(url, base);
  const content = root.querySelector('.content');
  const skip: ExtractedPage = { indexed: false, version, records: [], links };

  if (!content || metas(root, 'docsearch:index')[0] === 'false' || version === '') {
    return skip;
  }

  for (const selector of DROP) {
    content.querySelectorAll(selector).forEach((element) => element.remove());
  }

  content.querySelectorAll('.custom-block-title').forEach((title) => {
    if (DEFAULT_TITLES.has(clean(title.text).toUpperCase())) {
      title.remove();
    }
  });

  const h1 = content.querySelector('h1');
  const titleTag = root.querySelector('title')?.text ?? '';
  const title = clean(h1?.text ?? '') || clean(titleTag.replace(/\s+\|[^|]*$/, ''));
  const category = metas(root, 'docsearch:category')[0] ?? '';
  const tags = metas(root, 'docsearch:tags');

  const sections: Section[] = [{ level: 1, anchor: '', hierarchy: [title], prose: [], code: [] }];
  let h2 = '';

  const open = (level: 2 | 3, anchor: string, heading: string) => {
    if (level === 2) {
      h2 = heading;
    }

    const hierarchy = level === 2 || h2 === '' ? [title, heading] : [title, h2, heading];

    sections.push({ level, anchor, hierarchy, prose: [], code: [] });
  };

  const walk = (node: Node) => {
    const current = sections[sections.length - 1];

    if (node.nodeType === NodeType.TEXT_NODE) {
      current.prose.push(node.text);
      return;
    }

    if (!(node instanceof HTMLElement)) {
      return;
    }

    const tag = node.tagName;
    const id = node.getAttribute('id') ?? '';

    if (tag === 'H1') {
      return;
    }

    // h2/h3 are the only levels VitePress anchors (markdown.anchor.level in config.ts). One
    // without an id cannot be linked to, so it is read as text of the section it sits in.
    if ((tag === 'H2' || tag === 'H3') && id !== '') {
      open(tag === 'H2' ? 2 : 3, id, clean(node.text));
      return;
    }

    if (tag === 'PRE') {
      current.code.push(codeText(node));
      return;
    }

    const block = BLOCK.has(tag);

    if (block) {
      current.prose.push(' ');
    }

    node.childNodes.forEach(walk);

    if (block) {
      sections[sections.length - 1].prose.push(' ');
    }
  };

  content.childNodes.forEach(walk);

  const records = sections.map((section): SearchRecord => {
    const record = {
      version,
      category,
      title,
      hierarchy: section.hierarchy,
      anchor: section.anchor,
      url: section.anchor === '' ? url : `${url}#${section.anchor}`,
      content: clean(section.prose.join('')),
      code: section.code.filter((code) => code !== '').join('\n\n'),
      tags,
      level: section.level,
    };

    return { id: recordId(version, url, section.anchor), hash: recordHash(record), ...record };
  });

  return { indexed: true, version, records, links };
};
