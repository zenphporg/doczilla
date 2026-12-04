// Guards the search fixture site (tests/unit/fixtures/search). The scraper's tests
// depend on each page still rendering the structure it was written to cover, so a
// change to the theme or the markdown config that drops one shows up here, by name,
// instead of as a puzzling scraper failure. Regenerate with `bun run fixtures:search`.
//
// Assertions are about where things sit (inside which element, under which heading),
// not merely that a word occurs somewhere on the page.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const pages = new Map<string, string>();

const page = (name: string): string => {
  if (!pages.has(name)) {
    pages.set(name, readFileSync(new URL(`./fixtures/search/html/${name}.html`, import.meta.url), 'utf8'));
  }

  return pages.get(name)!;
};

const CONTENT = 'content max-w-none';

// The rendered markdown: from the theme's `.content` wrapper (Doc/Page.vue) to the
// aside, which follows it and carries its own "On this page" <h2>.
const content = (name: string): string => {
  const html = page(name);
  const start = html.indexOf(CONTENT);
  const end = html.indexOf('<nav class="fixed', start);

  expect(start, `${name}: no .content wrapper`).toBeGreaterThan(-1);
  expect(end, `${name}: no aside after .content`).toBeGreaterThan(start);

  return html.slice(start, end);
};

/** The heading ids of one level, in document order, whatever the attribute order. */
const ids = (html: string, tag: string): string[] =>
  [...html.matchAll(new RegExp(`<${tag}\\b[^>]*\\sid="([^"]+)"`, 'g'))].map((match) => match[1]);

/**
 * The outer HTML of the first <tag> whose opening tag matches `open`, balanced
 * against nested elements of the same tag. Throws when there is none.
 */
const element = (html: string, tag: string, open: RegExp): string => {
  const first = new RegExp(`<${tag}\\b[^>]*>`, 'g');
  let match: RegExpExecArray | null;

  while ((match = first.exec(html)) !== null) {
    // `open` must not carry the g or y flag: test() would then resume from lastIndex.
    if (!open.test(match[0])) {
      continue;
    }

    const tags = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, 'g');
    tags.lastIndex = match.index;
    let depth = 0;
    let next: RegExpExecArray | null;

    while ((next = tags.exec(html)) !== null) {
      depth += next[0].startsWith('</') ? -1 : 1;

      if (depth === 0) {
        return html.slice(match.index, tags.lastIndex);
      }
    }

    throw new Error(`unclosed <${tag}> matching ${open}`);
  }

  throw new Error(`no <${tag}> matching ${open}`);
};

/** From the heading with this id to the next h2 (or the end). */
const section = (html: string, id: string): string => {
  const start = html.search(new RegExp(`<h[1-6]\\b[^>]*\\sid="${id}"`));

  expect(start, `no heading #${id}`).toBeGreaterThan(-1);

  const end = html.indexOf('<h2', start + 1);

  return html.slice(start, end === -1 ? undefined : end);
};

const text = (html: string): string => html.replace(/<[^>]+>/g, '');

describe('9.0/index: sections and anchors', () => {
  const html = () => content('9.0/index');

  test('interpolates the frontmatter title into the h1, which has no id', () => {
    expect(html()).toContain('<h1>Fixture Home</h1>');
  });

  test('has an intro paragraph directly under the h1, before the [[toc]] nav', () => {
    expect(html()).toMatch(/<\/h1><p>[^<]*zephyrine[^<]*<\/p><nav class="table-of-contents">/);
  });

  test('renders [[toc]] as a nav of links to the h2 and h3 anchors', () => {
    const toc = element(html(), 'nav', /class="table-of-contents"/);

    for (const id of [...ids(html(), 'h2'), ...ids(html(), 'h3')]) {
      expect(toc).toContain(`href="#${id}"`);
    }
  });

  test('gives h2 ids, de-duplicates repeated headings and keeps a custom anchor', () => {
    expect(ids(html(), 'h2')).toEqual([
      'installation',
      'custom-anchor',
      'options',
      'options-1',
      'what-s-new',
      'the-kbd-helper-and-links',
      'links',
      'empty-section',
      'after-empty',
      'upgrading',
    ]);
  });

  test('gives sibling h3s ids, and resets to a later h2 with its own h3', () => {
    expect(ids(html(), 'h3')).toEqual(['requirements', 'downloading', 'verifying', 'from-8-x']);
    expect(ids(section(html(), 'installation'), 'h3')).toEqual(['requirements', 'downloading', 'verifying']);
    expect(ids(section(html(), 'upgrading'), 'h3')).toEqual(['from-8-x']);
  });

  test('renders h4 without an id, between the second h3 and the third', () => {
    const installation = section(html(), 'installation');
    const between = installation.slice(
      installation.indexOf('id="downloading"'),
      installation.indexOf('id="verifying"')
    );

    expect(between).toContain('<h4>Deep detail</h4>');
    expect(between).toContain('obsidianite');
  });

  test('ends every header anchor with a zero-width space', () => {
    const anchors = html().match(/<a class="header-anchor"[^>]*>[^<]*<\/a>/g) ?? [];

    expect(anchors.length).toBe(ids(html(), 'h2').length + ids(html(), 'h3').length);
    expect(anchors.every((anchor) => anchor.endsWith('>​</a>'))).toBe(true);
  });

  test('renders a heading that holds inline code and a link', () => {
    const heading = element(html(), 'h2', /id="the-kbd-helper-and-links"/);

    expect(heading).toContain('<code>kbd</code>');
    expect(heading).toContain('<a href="./code">links</a>');
  });

  test('has a table in the custom-anchor section, and inline code in prose', () => {
    expect(section(html(), 'custom-anchor')).toContain('<td>Prints lanternfish messages.</td>');
    expect(section(html(), 'what-s-new')).toContain('<code>inlineCode</code>');
  });

  test('has an empty section directly followed by the next heading', () => {
    expect(html()).toMatch(/<h2\b[^>]*\sid="empty-section"[^>]*>(?:(?!<\/h2>)[^])*<\/h2><h2\b[^>]*\sid="after-empty"/);
  });

  test('renders every kind of link the crawler must classify', () => {
    const links = element(section(html(), 'links'), 'ul', /<ul>/);

    for (const href of [
      '/9.0/code',
      './containers#custom-abstract',
      '#options',
      './index#options',
      './index',
      './missing',
      'https://example.com/external',
    ]) {
      expect(links).toContain(`href="${href}"`);
    }
  });
});

describe('9.0/containers: blocks whose text the old index deleted', () => {
  const html = () => content('9.0/containers');

  test('interpolates a frontmatter title with an ampersand, escaped', () => {
    expect(html()).toContain('<h1>Containers &amp; Callouts</h1>');
  });

  test.each([
    ['tip custom-block', 'cobblestone'],
    ['warning custom-block', 'brimstone'],
    ['danger custom-block', 'wolfsbane'],
    ['info custom-block', 'juniper'],
    ['custom-block abstract', 'osprey'],
    ['note custom-block github-alert', 'thistledown'],
    ['warning custom-block github-alert', 'foxglove'],
  ])('renders <div class="%s"> holding %s', (classes, word) => {
    // The first div with exactly these classes; a warning alert is not the warning block.
    expect(text(element(html(), 'div', new RegExp(`class="${classes}"`)))).toContain(word);
  });

  test('renders a custom container title', () => {
    expect(element(html(), 'div', /class="warning custom-block"/)).toContain(
      '<p class="custom-block-title">Custom warning title</p>'
    );
  });

  test('renders details with a summary, a heading with an id, and code inside', () => {
    const details = element(html(), 'details', /class="details custom-block"/);

    expect(details).toContain('<summary>Click to open</summary>');
    expect(ids(details, 'h3')).toEqual(['a-heading-inside-details']);
    expect(details).toContain('quince');
    expect(element(details, 'pre', /<pre/)).toContain('vermilion');
  });

  test('renders a nested list and literal braces inside the abstract', () => {
    const abstract = element(html(), 'div', /class="custom-block abstract"/);

    expect(abstract).toMatch(/<li>Params: <ul><li>[^<]*wolverine<\/li><\/ul><\/li>/);
    expect(abstract).toContain('<code>/api/{ptarmigan}</code>');
    expect(abstract).toContain('{stay}');
  });

  test('renders a plain blockquote with a link, not as an alert', () => {
    const quote = element(html(), 'blockquote', /<blockquote>/);

    expect(quote).toContain('heliotrope');
    expect(quote).toContain('<a href="./index">');
    expect(section(html(), 'blockquote')).not.toContain('github-alert');
  });

  test('nests a tip inside a details block', () => {
    const outer = element(section(html(), 'nested-containers'), 'details', /class="details custom-block"/);

    expect(outer).toContain('larkspur');
    expect(text(element(outer, 'div', /class="tip custom-block"/))).toContain('bergamot');
  });
});

describe('9.0/code: blocks the search must keep apart from prose', () => {
  const html = () => content('9.0/code');

  test('has no intro: the h1 is followed by the [[toc]] nav, then the first h2', () => {
    expect(html()).toMatch(/<h1>Code<\/h1><nav class="table-of-contents">(?:(?!<\/nav>)[^])*<\/nav><h2 /);
  });

  test('wraps fences with a copy button and a language label', () => {
    expect(html()).toContain('<button title="Copy Code" class="copy"></button><span class="lang">ts</span>');
  });

  test.each([
    ['line highlighted', 'kingfisher'],
    ['line has-focus', 'nightjar'],
    ['line diff remove', 'oldvalue'],
    ['line diff add', 'newvalue'],
  ])('marks the %s line holding %s', (classes, word) => {
    expect(html()).toMatch(
      new RegExp(`<span class="${classes}">(?:(?!</span></span>|\\n|<span class="line)[^])*${word}`)
    );
  });

  test('adds a line-numbers wrapper to every fence', () => {
    const fences = html().match(/<div class="language-/g) ?? [];

    expect(fences.length).toBeGreaterThan(0);
    expect(html().match(/<div class="line-numbers-wrapper" aria-hidden="true">/g)).toHaveLength(fences.length);
  });

  test('renders a code group whose blocks hold both tabs', () => {
    const group = element(html(), 'div', /class="vp-code-group/);

    expect(group).toMatch(/<label data-title="bun"[^>]*>bun<\/label>[^]*<label data-title="npm"/);
    const blocks = element(group, 'div', /class="blocks"/);

    expect(blocks.match(/<div class="language-/g)).toHaveLength(2);
    expect(blocks.match(/doczilla-sparrowhawk/g)).toHaveLength(2);
  });

  test('keeps a container written inside a fence as code, not a block', () => {
    const code = element(section(html(), 'example-of-a-container'), 'code', /<code>/);

    expect(text(code)).toContain('::: tip');
    expect(text(code)).toContain('wigeon');
    expect(html()).not.toContain('<div class="tip custom-block">');
  });

  test('renders a fence inside a list item', () => {
    // The section's own list: the [[toc]] nav above it is also made of <li>s.
    const item = element(section(html(), 'code-in-a-list'), 'li', /<li>/);

    expect(element(item, 'pre', /<pre/)).toContain('curlew');
  });
});

describe('9.0/components: what only the rendered page shows', () => {
  const html = () => content('9.0/components');

  test('renders a Vue component to its markup, in its section', () => {
    expect(section(html(), 'a-vue-component')).toContain('<span class="badge">Badge text about cormorant</span>');
  });

  test('keeps raw HTML and evaluates interpolation', () => {
    expect(section(html(), 'raw-html')).toContain('<div class="raw-html">Raw HTML about pipistrelle.</div>');
    expect(section(html(), 'interpolation')).toContain('Two plus two is 4.');
  });
});

describe('pages with little or no structure', () => {
  test('9.0/no-sections is an h1 and a paragraph, with no h2', () => {
    const html = content('9.0/no-sections');

    expect(html).toMatch(/<h1>A page without sections<\/h1><p>[^<]*meadowsweet/);
    expect(html).not.toContain('<h2');
  });

  test('9.0/readme has no frontmatter but still renders its h1 and section', () => {
    const html = content('9.0/readme');

    expect(html).toMatch(/<h1>Readme<\/h1><p>[^<]*rosebay/);
    expect(ids(html, 'h2')).toEqual(['contributing']);
  });
});

describe('demo: a version directory that is not a number', () => {
  test('renders a doc page with its sections', () => {
    const html = content('demo/index');

    expect(html).toMatch(/<h1>Demo Home<\/h1><p>[^<]*kittiwake/);
    expect(ids(html, 'h2')).toEqual(['demo-section']);
    expect(ids(section(html, 'demo-section'), 'h3')).toEqual(['demo-detail']);
  });
});

describe('8.x: a version named by its major only', () => {
  test('renders a doc page with its sections', () => {
    const html = content('8.x/index');

    expect(html).toMatch(/<h1>Major Version Home<\/h1><p>[^<]*sneezewort/);
    expect(ids(html, 'h2')).toEqual(['major-section']);
    expect(ids(section(html, 'major-section'), 'h3')).toEqual(['major-detail']);
  });
});

describe('pages a walker of dist/ meets that are not docs', () => {
  test.each(['index', 'maintenance', '404'])('%s.html has no .content wrapper', (name) => {
    // The class token in any position, not the theme's exact class string.
    expect(page(name)).not.toMatch(/class="(?:[^"]*\s)?content(?:\s[^"]*)?"/);
  });
});

describe('outside the content', () => {
  test('the aside carries its own h2, with no id, after .content', () => {
    const html = page('9.0/index');
    const aside = html.slice(html.indexOf('<nav class="fixed'));

    expect(aside).toMatch(/<h2 class="[^"]*aside-header[^"]*"> On this page <\/h2>/);
  });

  test('the sidebar links the pinned pages and leaves no-sections an orphan', () => {
    const html = page('9.0/index');
    // The pinned group, from its label to the start of the page content.
    const group = html.slice(html.indexOf('>Fixtures<'), html.indexOf(CONTENT));

    expect(group.length).toBeGreaterThan(0);

    for (const link of ['/9.0/containers', '/9.0/code', '/9.0/components', '/9.0/readme']) {
      expect(group).toContain(`href="${link}"`);
    }

    expect(html).not.toMatch(/href="[^"]*no-sections(?:\.html)?"/);
  });

  test('the site data is the pinned config, not this machine’s .env', () => {
    expect(page('9.0/index')).toContain('provider\\":\\"local\\"');
  });
});

// Frontmatter the scraper reads from the <head> (.vitepress/search-meta.ts).
describe('docsearch meta tags', () => {
  const meta = (name: string, key: string): string[] =>
    [...page(name).matchAll(new RegExp(`<meta name="docsearch:${key}" content="([^"]*)">`, 'g'))].map((m) => m[1]);

  test('9.0/index carries its version, category and one tag per tag, cleaned', () => {
    expect(meta('9.0/index', 'version')).toEqual(['9.0']);
    expect(meta('9.0/index', 'category')).toEqual(['Getting Started']);
    // `examples,` loses its trailing comma; `R&D` is entity-encoded like any attribute.
    expect(meta('9.0/index', 'tags')).toEqual(['fixtures', 'Atomic Breath', 'examples', 'UI', 'R&amp;D']);
    expect(meta('9.0/index', 'index')).toEqual([]);
  });

  test('a page without a category or tags gets neither tag', () => {
    expect(meta('9.0/no-sections', 'category')).toEqual([]);
    expect(meta('9.0/no-sections', 'tags')).toEqual([]);
    expect(meta('9.0/no-sections', 'version')).toEqual(['9.0']);
  });

  test('readme.md is kept out of the index and gets no category or tags', () => {
    expect(meta('9.0/readme', 'index')).toEqual(['false']);
    expect(meta('9.0/readme', 'category')).toEqual([]);
    expect(meta('9.0/readme', 'tags')).toEqual([]);
  });

  test('a non-numeric version directory is still a version', () => {
    expect(meta('demo/index', 'version')).toEqual(['demo']);
  });

  test('a major-only version directory (8.x) is a version', () => {
    expect(meta('8.x/index', 'version')).toEqual(['8.x']);
  });

  test('root pages have no version', () => {
    expect(meta('index', 'version')).toEqual([]);
    expect(meta('maintenance', 'version')).toEqual([]);
  });
});
