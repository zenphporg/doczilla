// The pure parts of search outside the scraper: the frontmatter meta tags the config emits,
// and the helpers both search boxes use to scope, highlight and label results.
import { describe, expect, test } from 'vitest';
import { isSearchable, normaliseTags, pageVersion, searchMeta } from '../../.vitepress/search-meta.ts';
import {
  MARK_END,
  MARK_START,
  highlight,
  knownVersions,
  searchVersion,
  splitMarked,
  tokenize,
  toHit,
} from '@/support/search';
import type { SearchRecord } from '@/types';

describe('search-meta', () => {
  test.each([
    [
      ['a', ' Atomic Breath ', 'examples,', 'UI', 'R&D', 'a'],
      ['a', 'Atomic Breath', 'examples', 'UI', 'R&D'],
    ],
    ['one, two ,three', ['one', 'two', 'three']],
    [[2.0, null, '', ' , '], ['2']],
    [undefined, []],
    [{ not: 'a list' }, []],
  ])('normaliseTags(%j) → %j', (raw, expected) => {
    expect(normaliseTags(raw)).toEqual(expected);
  });

  test('version is the first directory', () => {
    expect(pageVersion('2.0/ui-helpers.md')).toBe('2.0');
    expect(pageVersion('demo/a/b.md')).toBe('demo');
    expect(pageVersion('index.md')).toBe('');
  });

  test('readme.md and search: false opt out', () => {
    expect(isSearchable('2.0/readme.md', {})).toBe(false);
    expect(isSearchable('2.0/README.md', {})).toBe(false);
    expect(isSearchable('2.0/readme-first.md', {})).toBe(true);
    expect(isSearchable('2.0/x.md', { search: false })).toBe(false);
  });

  test('searchMeta emits one tag per tag and nothing it has no value for', () => {
    expect(searchMeta('2.0/x.md', { category: ' Intro ', tags: ['a', 'b'] })).toEqual([
      ['meta', { name: 'docsearch:version', content: '2.0' }],
      ['meta', { name: 'docsearch:category', content: 'Intro' }],
      ['meta', { name: 'docsearch:tags', content: 'a' }],
      ['meta', { name: 'docsearch:tags', content: 'b' }],
    ]);
    expect(searchMeta('index.md', { category: '' })).toEqual([]);
  });
});

describe('support/search', () => {
  test('searchVersion falls back to the default at the root', () => {
    expect(searchVersion('2.0/index.md', '1.0')).toBe('2.0');
    expect(searchVersion('demo/x.md', '1.0')).toBe('demo');
    expect(searchVersion('index.md', '2.0')).toBe('2.0');
  });

  test('splitMarked turns Meilisearch delimiters into parts', () => {
    expect(splitMarked(`a ${MARK_START}b${MARK_END} c ${MARK_START}d${MARK_END}`)).toEqual([
      { text: 'a ', match: false },
      { text: 'b', match: true },
      { text: ' c ', match: false },
      { text: 'd', match: true },
    ]);
    expect(splitMarked('plain')).toEqual([{ text: 'plain', match: false }]);
    expect(splitMarked('')).toEqual([]);
  });

  test('highlight marks every occurrence from a word start, case-insensitively', () => {
    const parts = highlight('Kingfisher and kingfisher, not akingfisher.', ['kingfisher']);

    expect(parts.filter((p) => p.match).map((p) => p.text)).toEqual(['Kingfisher', 'kingfisher']);
  });

  test('highlight crops long text around the first match, at word boundaries', () => {
    const text = `${'word '.repeat(60)}target ${'tail '.repeat(60)}`.trim();
    const parts = highlight(text, ['target'], 80);
    const joined = parts.map((p) => p.text).join('');

    expect(parts[0]).toEqual({ text: '… ', match: false });
    expect(parts.at(-1)).toEqual({ text: ' …', match: false });
    expect(parts.some((p) => p.match && p.text === 'target')).toBe(true);
    expect(
      joined
        .replace(/…/g, '')
        .trim()
        .split(' ')
        .every((w) => ['word', 'target', 'tail'].includes(w))
    ).toBe(true);
  });

  test('highlight with no terms is a plain crop; regex characters in terms are literal', () => {
    expect(highlight('short', [])).toEqual([{ text: 'short', match: false }]);
    expect(highlight('', [])).toEqual([]);
    expect(highlight('a (b) c', ['(b)']).filter((p) => p.match)).toEqual([{ text: '(b)', match: true }]);
    expect(highlight('abc', ['a.c']).filter((p) => p.match)).toEqual([]);
  });

  test('toHit builds the breadcrumb from category and the headings above the section', () => {
    const record: SearchRecord = {
      id: 'x',
      hash: 'y',
      version: '2.0',
      category: 'Intro',
      title: 'Page',
      hierarchy: ['Page', 'Install', 'Requirements'],
      anchor: 'requirements',
      url: '/2.0/page#requirements',
      content: '',
      code: '',
      tags: [],
      level: 3,
    };

    expect(toHit(record, [])).toMatchObject({ breadcrumb: ['Intro', 'Page', 'Install'], heading: 'Requirements' });
    expect(toHit({ ...record, category: '', hierarchy: ['Page'] }, [])).toMatchObject({
      breadcrumb: [],
      heading: 'Page',
    });
  });

  test('the version must be one the site has; anything else is the default', () => {
    const known = knownVersions({
      versions: [{ text: '2.0', link: '/2.0/' }],
      sidebar: { '/2.0/': [], '/demo/': [] },
    });

    expect(known).toEqual(['2.0', 'demo']);
    expect(searchVersion('demo/x.md', '2.0', known)).toBe('demo');
    // A 404 for a dropped version, or a base path showing up as a directory.
    expect(searchVersion('1.0/gone.md', '2.0', known)).toBe('2.0');
    expect(searchVersion('docs/2.0/x.md', '2.0', known)).toBe('2.0');
  });

  test('tokenize splits on tabs, punctuation and symbols', () => {
    expect(tokenize('\tfoo := bar')).toEqual(['foo', 'bar']);
    expect(tokenize('use x=width|height')).toEqual(['use', 'x', 'width', 'height']);
    expect(tokenize('R&D, über-cool')).toEqual(['R', 'D', 'über', 'cool']);
  });

  test('the crop never cuts away the match', () => {
    const afterLongToken = highlight(`${'x'.repeat(200)} foo bar`, ['foo']);
    const afterShortWord = highlight(`short ${'y'.repeat(200)} foo`, ['foo']);

    expect(afterLongToken.some((p) => p.match && p.text === 'foo')).toBe(true);
    expect(afterShortWord.some((p) => p.match && p.text === 'foo')).toBe(true);
  });
});
