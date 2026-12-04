// Where pages come from: the built files in dist/, or a running site over HTTP.
//
// Both return the same thing, so the rest of the scraper cannot tell them apart: the pages,
// the site's base/cleanUrls (read from the pages' own __VP_SITE_DATA__, so nothing here
// imports the VitePress config), and the links that point nowhere.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { extractPage, readSiteData, type ExtractedPage, type SiteData } from './extract.ts';

export interface ScrapedPage extends ExtractedPage {
  url: string;
}

export interface DeadLink {
  from: string;
  to: string;
}

export interface ScrapeResult {
  site: SiteData;
  pages: ScrapedPage[];
  /** Internal links to a page that does not exist. */
  deadLinks: DeadLink[];
  /** Indexed pages no other page links to. Only a walk of the files can find these. */
  orphans: string[];
}

/**
 * File types that are never pages. A list, not "anything with a dot": under clean URLs a page
 * slug can contain one (/2.0/upgrade-9.1).
 */
const ASSET =
  /\.(?:png|jpe?g|gif|svg|webp|avif|ico|bmp|css|m?js|map|json|xml|txt|md|pdf|zip|gz|tgz|woff2?|ttf|otf|eot|mp[34]|webm|ogg|wav|webmanifest|csv|ya?ml|wasm)$/i;

/** The top-level output folders of a build that hold no pages: the bundle and our own index. */
export const OUTPUT_DIRS = ['assets', 'search'];

const decode = (path: string): string => {
  try {
    return decodeURI(path);
  } catch {
    // A raw-HTML href with a stray % ('/100%-done'): keep it as written rather than fail the build.
    return path;
  }
};

/**
 * One key per page however a link spells it: './index', '/9.0/index.html' and '/9.0/' are
 * all '/9.0/'. Returns null for anything that is not a page of this site.
 */
export const pageKey = (href: string, from: string, base: string): string | null => {
  let url: URL;

  try {
    url = new URL(href, new URL(from, 'http://site.invalid'));
  } catch {
    return null;
  }

  if (url.origin !== 'http://site.invalid' || !url.pathname.startsWith(base) || ASSET.test(url.pathname)) {
    return null;
  }

  return decode(url.pathname)
    .replace(/\.html?$/, '')
    .replace(/\/index$/, '/');
};

/** 'a/b.html' → '/a/b' (or '/a/b.html' without clean URLs); 'a/index.html' → '/a/'. */
export const urlForFile = (relative: string, site: SiteData): string => {
  const file = relative.split(path.sep).join('/');
  const page = file.replace(/(^|\/)index\.html$/, '$1');

  return site.base + (page.endsWith('/') || page === '' || site.cleanUrls ? page.replace(/\.html$/, '') : page);
};

const walk = async (dir: string, top = true): Promise<string[]> => {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        // Only at the top: a docs folder called search/ or assets/ deeper down holds real pages.
        return top && OUTPUT_DIRS.includes(entry.name) ? [] : walk(full, false);
      }

      return entry.name.endsWith('.html') ? [full] : [];
    })
  );

  return files.flat();
};

/** Dead links and orphans, from the link graph of every page found. */
const checkLinks = (pages: ScrapedPage[], site: SiteData, missing: DeadLink[] = []) => {
  const known = new Set(pages.map((page) => pageKey(page.url, '/', site.base)));
  // '/2.0' is served as '/2.0/', so it is not dead.
  const exists = (key: string) => known.has(key) || known.has(`${key}/`);
  const linked = new Set<string>();
  const deadLinks = [...missing];

  for (const page of pages) {
    const self = pageKey(page.url, '/', site.base);

    for (const href of page.links) {
      const key = pageKey(href, page.url, site.base);

      if (key === null || key === self) {
        continue;
      }

      linked.add(key);
      linked.add(`${key}/`);

      if (!exists(key) && !deadLinks.some((dead) => dead.to === key)) {
        deadLinks.push({ from: page.url, to: key });
      }
    }
  }

  const orphans = pages
    .filter((page) => page.indexed && !linked.has(pageKey(page.url, '/', site.base) ?? ''))
    .map((page) => page.url);

  return { deadLinks, orphans };
};

/** Every page in a built site. 404.html is VitePress's not-found page, not a page of the docs. */
export const fromDist = async (dir: string): Promise<ScrapeResult> => {
  const files = (await walk(dir)).filter((file) => path.relative(dir, file) !== '404.html').sort();

  if (files.length === 0) {
    throw new Error(`No HTML pages under ${dir}. Run \`bun run build\` first.`);
  }

  const htmls = await Promise.all(files.map((file) => fs.readFile(file, 'utf8')));
  const site = htmls.map(readSiteData).find((data) => data !== null);

  if (!site) {
    throw new Error(`No __VP_SITE_DATA__ in the pages under ${dir}: is this a VitePress build?`);
  }

  const pages = files.map((file, i) => {
    const url = urlForFile(path.relative(dir, file), site);

    return { url, ...extractPage(htmls[i], url, site.base) };
  });

  return { site, pages, ...checkLinks(pages, site) };
};

/**
 * Crawl a running site from its home page and sidebar, following its own links. Works on a
 * preview or a deployed site. Not on `vitepress dev`: the dev server renders in the browser,
 * so its HTML has no content to read.
 */
export const fromUrl = async (origin: string, concurrency = 8): Promise<ScrapeResult> => {
  const start = new URL(origin);
  const home = await fetch(start);

  if (!home.ok) {
    throw new Error(`${start.href} answered ${home.status}.`);
  }

  const homeHtml = await home.text();
  const site = readSiteData(homeHtml);

  if (!site) {
    throw new Error(`No __VP_SITE_DATA__ at ${start.href}: is this a VitePress site?`);
  }

  const queue: { key: string; from: string }[] = [];
  const seen = new Set<string>();
  const pages: ScrapedPage[] = [];
  const missing: DeadLink[] = [];

  const enqueue = (links: string[], from: string) => {
    for (const href of links) {
      const key = pageKey(href, from, site.base);

      if (key !== null && !seen.has(key)) {
        seen.add(key);
        queue.push({ key, from });
      }
    }
  };

  const visit = async ({ key, from }: { key: string; from: string }) => {
    const response = await fetch(new URL(key, start.origin));

    if (response.status === 404) {
      missing.push({ from, to: key });
      return;
    }

    if (!response.ok) {
      throw new Error(`${key} answered ${response.status}.`);
    }

    if (!(response.headers.get('content-type') ?? '').includes('html')) {
      return;
    }

    // After a redirect ('/2.0' → '/2.0/') the page is wherever it landed.
    const url = pageKey(new URL(response.url).pathname, '/', site.base) ?? key;

    if (url !== key && seen.has(url)) {
      return;
    }

    seen.add(url);

    const page = { url, ...extractPage(await response.text(), url, site.base) };

    pages.push(page);
    enqueue(page.links, url);
  };

  seen.add(pageKey(start.pathname, '/', site.base) ?? site.base);
  pages.push({ url: start.pathname, ...extractPage(homeHtml, start.pathname, site.base) });
  enqueue(pages[0].links, start.pathname);

  let busy = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    // Workers share the queue; a worker that finds it empty waits for the others to refill it.
    while (queue.length > 0 || busy > 0) {
      const next = queue.shift();

      if (!next) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        continue;
      }

      busy++;

      try {
        await visit(next);
      } finally {
        busy--;
      }
    }
  });

  await Promise.all(workers);

  if (!pages.some((page) => page.indexed)) {
    throw new Error(
      `Found ${pages.length} page(s) at ${start.origin} but none with content. If this is \`vitepress dev\`, ` +
        'crawl `bun run preview` or the deployed site instead: the dev server renders pages in the browser.'
    );
  }

  pages.sort((a, b) => a.url.localeCompare(b.url));

  return { site, pages, ...checkLinks(pages, site, missing) };
};
