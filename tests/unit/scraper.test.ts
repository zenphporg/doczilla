// The search scraper (bin/scripts/scraper), run against the fixture site's committed HTML.
// search-fixtures.test.ts guards that each fixture page still has the structure a case here
// relies on; this file checks what the scraper makes of it.
import { promises as fs, readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { extractPage } from '../../bin/scripts/scraper/extract.ts';
import { describeError, errorCode, isTlsFailure } from '../../bin/scripts/scraper/meili.ts';
import { recordHash, recordId } from '../../bin/scripts/scraper/ids.ts';
import { byVersion, writeIndex } from '../../bin/scripts/scraper/index.ts';
import { fromDist, fromUrl, pageKey, urlForFile, type ScrapeResult } from '../../bin/scripts/scraper/sources.ts';
import type { SearchRecord } from '../../.vitepress/theme/types.ts';
import { serveStatic } from '../support/static-server.ts';

const HTML = path.join(import.meta.dirname, 'fixtures/search/html');
const file = (name: string) => readFileSync(path.join(HTML, `${name}.html`), 'utf8');

let site: ScrapeResult;

beforeAll(async () => {
  site = await fromDist(HTML);
});

const records = (url: string): SearchRecord[] => {
  const page = site.pages.find((candidate) => candidate.url === url);

  if (!page) {
    throw new Error(`no page ${url}; have ${site.pages.map((p) => p.url).join(', ')}`);
  }

  return page.records;
};

const record = (url: string): SearchRecord => {
  const [page, anchor = ''] = url.split('#');
  const found = records(page).find((candidate) => candidate.anchor === anchor);

  if (!found) {
    throw new Error(`no record ${url}`);
  }

  return found;
};

describe('which pages are indexed', () => {
  test('doc pages are, home/maintenance/readme are not, 404 is never read', () => {
    const indexed = site.pages.filter((page) => page.indexed).map((page) => page.url);
    const skipped = site.pages.filter((page) => !page.indexed).map((page) => page.url);

    expect(indexed.sort()).toEqual(
      ['/8.x/', '/9.0/', '/9.0/code', '/9.0/components', '/9.0/containers', '/9.0/no-sections', '/demo/'].sort()
    );
    expect(skipped.sort()).toEqual(['/', '/9.0/readme', '/maintenance']);
  });

  test('site settings come from the pages themselves', () => {
    expect(site.site.base).toBe('/');
    expect(site.site.cleanUrls).toBe(true);
  });

  test('versions come from the docsearch:version meta, numeric or not', () => {
    expect(records('/9.0/').every((r) => r.version === '9.0')).toBe(true);
    expect(records('/demo/').every((r) => r.version === 'demo')).toBe(true);
    expect(records('/8.x/').every((r) => r.version === '8.x')).toBe(true);
  });

  test('a major-only version (8.x) is scraped like any other', () => {
    expect(records('/8.x/').map((r) => r.anchor)).toEqual(['', 'major-section', 'major-detail']);
    expect(record('/8.x/#major-detail').url).toBe('/8.x/#major-detail');
    expect(record('/8.x/#major-detail').content).toContain('butterbur');
  });
});

describe('9.0/index: sections', () => {
  test('one record per h2/h3, in document order, plus the intro', () => {
    expect(records('/9.0/').map((r) => r.anchor)).toEqual([
      '',
      'installation',
      'requirements',
      'downloading',
      'verifying',
      'custom-anchor',
      'options',
      'options-1',
      'what-s-new',
      'the-kbd-helper-and-links',
      'links',
      'empty-section',
      'after-empty',
      'upgrading',
      'from-8-x',
    ]);
  });

  test('every record anchor is a real id on its page', () => {
    for (const page of site.pages.filter((p) => p.indexed)) {
      const html = file(page.url.endsWith('/') ? `${page.url.slice(1)}index` : page.url.slice(1));

      for (const r of page.records.filter((r) => r.anchor !== '')) {
        expect(html, `${r.url}`).toMatch(new RegExp(`\\sid="${r.anchor}"`));
      }
    }
  });

  test('the intro is the text before the first h2, without the [[toc]]', () => {
    const intro = record('/9.0/');

    expect(intro.level).toBe(1);
    expect(intro.url).toBe('/9.0/');
    expect(intro.hierarchy).toEqual(['Fixture Home']);
    expect(intro.content).toContain('zephyrine');
    expect(intro.content).not.toContain('Requirements');
  });

  test('h3 sections carry their h2; h4 text folds into its h3', () => {
    expect(record('/9.0/#requirements').hierarchy).toEqual(['Fixture Home', 'Installation', 'Requirements']);
    expect(record('/9.0/#requirements').level).toBe(3);
    expect(record('/9.0/#requirements').content).toBe('Node 25 or later A terminal with gallimaufry support');
    expect(record('/9.0/#downloading').content).toContain('Deep detail Fourth-level text about obsidianite');
    expect(record('/9.0/#installation').content).not.toContain('cinnabar');
  });

  test('custom and duplicate anchors are read, not derived', () => {
    expect(record('/9.0/#custom-anchor').hierarchy.at(-1)).toBe('Configuration');
    expect(record('/9.0/#options').content).toContain('marzipan');
    expect(record('/9.0/#options-1').content).toContain('tamarind');
    expect(record('/9.0/#options').id).not.toBe(record('/9.0/#options-1').id);
  });

  test('headings read as text: no anchor glyph, inline code and links kept as words', () => {
    expect(record('/9.0/#what-s-new').hierarchy.at(-1)).toBe("What's new?");
    expect(record('/9.0/#the-kbd-helper-and-links').hierarchy.at(-1)).toBe('The kbd helper and links');
    expect(records('/9.0/').every((r) => !/[​#]/.test(r.hierarchy.join('')))).toBe(true);
  });

  test('table cells and inline code are prose', () => {
    expect(record('/9.0/#custom-anchor').content).toContain('Option Default Meaning verbose false Prints lanternfish');
  });

  test('an empty section still gets a record, so its heading is findable', () => {
    expect(record('/9.0/#empty-section').content).toBe('');
  });

  test('frontmatter category and tags reach every record', () => {
    expect(record('/9.0/#installation').category).toBe('Getting Started');
    expect(record('/9.0/#installation').tags).toEqual(['fixtures', 'Atomic Breath', 'examples', 'UI', 'R&D']);
    expect(record('/9.0/no-sections').category).toBe('');
    expect(record('/9.0/no-sections').tags).toEqual([]);
  });
});

describe('9.0/containers: what the old index deleted', () => {
  test('container bodies are prose; default titles go, custom titles stay', () => {
    const built = record('/9.0/containers#built-in-containers').content;

    expect(built).toContain('A tip about cobblestone.');
    expect(built).toContain('Custom warning title A warning about brimstone.');
    expect(built).toContain('wolfsbane');
    expect(built).toContain('juniper');
    expect(built).toContain('Click to open Hidden details about saffron.');
    expect(built).not.toMatch(/\b(TIP|DANGER|INFO)\b/);
  });

  test('a heading inside a container opens its own section, code kept apart', () => {
    const inside = record('/9.0/containers#a-heading-inside-details');

    expect(inside.hierarchy).toEqual(['Containers & Callouts', 'Built-in containers', 'A heading inside details']);
    expect(inside.content).toBe('Text under that heading about quince.');
    expect(inside.code).toBe("const hiddenInDetails = 'vermilion';");
  });

  test('braces and nested lists survive', () => {
    const abstract = record('/9.0/containers#custom-abstract').content;

    expect(abstract).toContain('REQUIREMENTS');
    expect(abstract).toContain('/api/{ptarmigan}');
    expect(abstract).toContain('nested item about wolverine');
    expect(abstract).toContain('Literal braces {stay} in prose about osprey');
  });

  test('alerts, blockquotes and nested containers', () => {
    expect(record('/9.0/containers#github-alerts').content).toBe(
      'A note alert about thistledown. A warning alert about foxglove.'
    );
    expect(record('/9.0/containers#blockquote').content).toContain('heliotrope');
    expect(record('/9.0/containers#nested-containers').content).toContain('larkspur');
    expect(record('/9.0/containers#nested-containers').content).toContain('bergamot');
  });

  test('the title is the h1, decoded', () => {
    expect(record('/9.0/containers').title).toBe('Containers & Callouts');
  });
});

describe('9.0/code: code apart from prose', () => {
  test('code goes to `code`, one line per line, no line numbers or copy button', () => {
    const highlighted = record('/9.0/code#highlighted-lines');

    expect(highlighted.content).toBe('');
    expect(highlighted.code).toBe("const plain = 'ordinary';\nconst highlighted = 'kingfisher';");
  });

  test('diff lines are all kept', () => {
    expect(record('/9.0/code#focus-and-diff').code).toContain('oldvalue');
    expect(record('/9.0/code#focus-and-diff').code).toContain('newvalue');
  });

  test('a code group keeps every block and drops the tab labels', () => {
    const group = record('/9.0/code#code-group');

    expect(group.code).toContain('bun add doczilla-sparrowhawk');
    expect(group.code).toContain('npm install doczilla-sparrowhawk');
    expect(group.content).toBe('');
  });

  test('a container written inside a fence is code, not a container', () => {
    const example = record('/9.0/code#example-of-a-container');

    expect(example.code).toContain('::: tip');
    expect(example.code).toContain('wigeon');
    expect(example.content).toBe('');
  });

  test('code inside a list item', () => {
    expect(record('/9.0/code#code-in-a-list').content).toBe('Run the command:');
    expect(record('/9.0/code#code-in-a-list').code).toBe('echo curlew');
  });

  test('an h1 followed only by the [[toc]] gives an empty intro', () => {
    expect(record('/9.0/code').content).toBe('');
  });
});

describe('9.0/components and demo', () => {
  test('rendered Vue components, raw HTML and interpolation', () => {
    expect(record('/9.0/components#a-vue-component').content).toBe('Badge text about cormorant');
    expect(record('/9.0/components#raw-html').content).toBe('Raw HTML about pipistrelle.');
    expect(record('/9.0/components#interpolation').content).toBe('Two plus two is 4.');
  });

  test('demo sections nest like any version', () => {
    expect(record('/demo/#demo-detail').hierarchy).toEqual(['Demo Home', 'Demo section', 'Demo detail']);
  });
});

describe('links', () => {
  test('dead internal links are reported once, with where they were found', () => {
    expect(site.deadLinks).toEqual([{ from: '/9.0/', to: '/9.0/missing' }]);
  });

  test('pages nothing links to are reported', () => {
    // 8.x's one page links only to itself, and the version picker navigates in script, not through an <a>.
    expect(site.orphans).toEqual(['/8.x/', '/9.0/no-sections']);
  });

  test.each([
    ['./index', '/9.0/', '/', '/9.0/'],
    ['./index#options', '/9.0/', '/', '/9.0/'],
    ['/9.0/index.html', '/', '/', '/9.0/'],
    ['./containers#custom-abstract', '/9.0/', '/', '/9.0/containers'],
    ['../demo/', '/9.0/code', '/', '/demo/'],
    ['/assets/style.css', '/', '/', null],
    ['/logo.svg', '/', '/', null],
    ['https://example.com/x', '/', '/', null],
    ['/other/x', '/docs/', '/docs/', null],
    ['x', '/docs/2.0/', '/docs/', '/docs/2.0/x'],
  ])('pageKey(%s from %s, base %s) → %s', (href, from, base, expected) => {
    expect(pageKey(href, from, base)).toBe(expected);
  });

  test.each([
    ['index.html', true, '/'],
    ['2.0/index.html', true, '/2.0/'],
    ['2.0/ui-helpers.html', true, '/2.0/ui-helpers'],
    ['2.0/ui-helpers.html', false, '/2.0/ui-helpers.html'],
    ['2.0/index.html', false, '/2.0/'],
  ])('urlForFile(%s, cleanUrls %s) → %s', (relative, cleanUrls, expected) => {
    expect(urlForFile(relative, { base: '/', cleanUrls, sidebar: {} })).toBe(expected);
  });

  test('base is prefixed', () => {
    expect(urlForFile('2.0/x.html', { base: '/docs/', cleanUrls: true, sidebar: {} })).toBe('/docs/2.0/x');
  });
});

describe('ids', () => {
  const edit = (html: string) => html.replace('mentions zephyrine', 'now mentions zephyrine and more');

  test('editing a paragraph changes hash, not id', () => {
    const before = extractPage(file('9.0/index'), '/9.0/').records;
    const after = extractPage(edit(file('9.0/index')), '/9.0/').records;

    expect(after.map((r) => r.id)).toEqual(before.map((r) => r.id));
    expect(after[0].hash).not.toBe(before[0].hash);
    expect(after.slice(1).map((r) => r.hash)).toEqual(before.slice(1).map((r) => r.hash));
  });

  test('ids are unique across the site and differ by version, page and anchor', () => {
    const all = site.pages.flatMap((page) => page.records.map((r) => r.id));

    expect(new Set(all).size).toBe(all.length);
    expect(recordId('9.0', '/9.0/', 'x')).not.toBe(recordId('8.0', '/9.0/', 'x'));
    expect(recordId('9.0', '/9.0/', 'x')).toBe(recordId('9.0', '/9.0/#x', 'x'));
  });

  test('hash ignores key order and covers every field', () => {
    const { id: _id, hash: _hash, ...fields } = record('/9.0/#options');
    const reordered = Object.fromEntries(Object.entries(fields).reverse()) as typeof fields;

    expect(recordHash(reordered)).toBe(recordHash(fields));
    expect(recordHash({ ...fields, tags: ['other'] })).not.toBe(recordHash(fields));
  });
});

describe('writer', () => {
  test('one file per version, plus versions.json; stale files removed', async () => {
    const out = await fs.mkdtemp(path.join(tmpdir(), 'doczilla-search-'));

    await fs.writeFile(path.join(out, 'stale.json'), '[]');
    await writeIndex(byVersion(site), out);

    expect((await fs.readdir(out)).sort()).toEqual(['8.x.json', '9.0.json', 'demo.json', 'versions.json']);
    expect(JSON.parse(await fs.readFile(path.join(out, 'versions.json'), 'utf8'))).toEqual(['8.x', '9.0', 'demo']);

    const nine = JSON.parse(await fs.readFile(path.join(out, '9.0.json'), 'utf8')) as SearchRecord[];

    expect(nine.length).toBe(
      site.pages.filter((p) => p.version === '9.0' && p.indexed).flatMap((p) => p.records).length
    );
    expect(nine.some((r) => r.url.startsWith('/9.0/readme'))).toBe(false);

    await fs.rm(out, { recursive: true });
  });
});

describe('crawling a running site', () => {
  let server: Server;
  let origin: string;

  beforeAll(async () => {
    ({ server, origin } = await serveStatic(HTML));
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  test('finds every linked page, the same records as the files, and the dead link', async () => {
    const crawl = await fromUrl(origin, 4);
    const linked = site.pages.filter((p) => p.indexed && !site.orphans.includes(p.url));

    expect(
      crawl.pages
        .filter((p) => p.indexed)
        .map((p) => p.url)
        .sort()
    ).toEqual(linked.map((p) => p.url).sort());

    for (const page of linked) {
      expect(crawl.pages.find((p) => p.url === page.url)?.records).toEqual(page.records);
    }

    expect(crawl.deadLinks).toEqual([{ from: '/9.0/', to: '/9.0/missing' }]);
  });
});

// Regressions found in review: each built from a copy of the fixture site with one change.
describe('awkward sites', () => {
  const copySite = async (change: (dir: string) => Promise<void>) => {
    const dir = await fs.mkdtemp(path.join(tmpdir(), 'doczilla-site-'));

    await fs.cp(HTML, dir, { recursive: true });
    await change(dir);

    return dir;
  };

  const addPage = async (dir: string, relative: string, linkAs = `/${relative.replace(/\.html$/, '')}`) => {
    const source = await fs.readFile(path.join(dir, '9.0/no-sections.html'), 'utf8');
    const index = path.join(dir, '9.0/index.html');

    await fs.mkdir(path.dirname(path.join(dir, relative)), { recursive: true });
    await fs.writeFile(path.join(dir, relative), source);
    await fs.writeFile(index, (await fs.readFile(index, 'utf8')).replace('</h1>', `</h1><a href="${linkAs}">x</a>`));
  };

  test('a docs folder named search/ or assets/ below the top is read', async () => {
    const dir = await copySite(async (d) => {
      await addPage(d, '9.0/search/setup.html');
      await addPage(d, '9.0/assets/overview.html');
    });
    const result = await fromDist(dir);

    expect(result.pages.map((p) => p.url)).toEqual(
      expect.arrayContaining(['/9.0/search/setup', '/9.0/assets/overview'])
    );
    expect(result.deadLinks).toEqual([{ from: '/9.0/', to: '/9.0/missing' }]);
  });

  test('a page slug with a dot is a page, not an asset', async () => {
    const dir = await copySite((d) => addPage(d, '9.0/upgrade-9.1.html'));
    const result = await fromDist(dir);

    expect(pageKey('/9.0/upgrade-9.1', '/', '/')).toBe('/9.0/upgrade-9.1');
    expect(result.orphans).toEqual(['/8.x/', '/9.0/no-sections']);
  });

  test('a link without the trailing slash is not dead', () => {
    expect(pageKey('/9.0', '/', '/')).toBe('/9.0');
  });

  test('a raw href with a stray % does not fail the scrape', async () => {
    const dir = await copySite(async (d) => {
      const file = path.join(d, '9.0/code.html');
      await fs.writeFile(
        file,
        (await fs.readFile(file, 'utf8')).replace('</h1>', '</h1><a href="/9.0/100%-done">x</a>')
      );
    });
    const result = await fromDist(dir);

    expect(result.deadLinks).toContainEqual({ from: '/9.0/code', to: '/9.0/100%-done' });
  });

  test('writeIndex leaves everything but stale .json files alone', async () => {
    const out = await fs.mkdtemp(path.join(tmpdir(), 'doczilla-out-'));

    await fs.mkdir(path.join(out, 'keep'));
    await fs.writeFile(path.join(out, 'keep/important.txt'), 'x');
    await fs.writeFile(path.join(out, 'notes.txt'), 'x');
    await fs.writeFile(path.join(out, 'old.json'), '[]');
    await writeIndex(byVersion(site), out);

    expect((await fs.readdir(out)).sort()).toEqual([
      '8.x.json',
      '9.0.json',
      'demo.json',
      'keep',
      'notes.txt',
      'versions.json',
    ]);
  });
});

describe('push errors', () => {
  const wrapped = (code: string, url: string) =>
    new Error(`Request to ${url} has failed`, { cause: new TypeError('fetch failed', { cause: { code } }) });

  test('the transport code is found down the cause chain', () => {
    expect(errorCode(wrapped('ECONNREFUSED', 'http://x/indexes/concerts'))).toBe('ECONNREFUSED');
    expect(describeError(wrapped('ECONNREFUSED', 'http://x'))).toBe('Request to http://x has failed (ECONNREFUSED)');
    expect(errorCode(new Error('plain'))).toBeUndefined();
  });

  test('a URL containing "cert" is not mistaken for a TLS failure', () => {
    expect(isTlsFailure(wrapped('ECONNREFUSED', 'https://certs.internal/indexes/concerts'))).toBe(false);
    expect(isTlsFailure(wrapped('UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'https://x'))).toBe(true);
    expect(isTlsFailure(wrapped('DEPTH_ZERO_SELF_SIGNED_CERT', 'https://x'))).toBe(true);
  });
});
