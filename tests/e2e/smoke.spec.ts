import { test, expect, type Page, type Route } from '@playwright/test';
import { watchConsole } from './support/console';
import type { SearchRecord } from '@/types';

const hit = (over: Partial<SearchRecord> = {}): SearchRecord => ({
  id: 1,
  title: 'The Atomic Breath',
  category: 'Unleashing the Beast',
  version: 'demo',
  header: 'The Blue Beam',
  slug: 'the-blue-beam',
  content: 'Godzilla charges the beam before release.',
  url: '/demo/the-atomic-breath#the-blue-beam',
  ...over,
});

// Stub Meilisearch at the network layer. Keeps the suite hermetic — no server, no
// keys, no certificate authority — and makes the zero-results path assertable,
// which is awkward to trigger reliably against a real index.
const stubSearch = (page: Page) =>
  page.route('**/indexes/**/search*', async (route: Route) => {
    const query = (route.request().postDataJSON()?.q ?? '').toLowerCase();
    const hits = query.includes('kaiju')
      ? [hit(), hit({ id: 2, header: 'The Nuclear Nature', slug: 'the-nuclear-nature' })]
      : [];

    await route.fulfill({ json: { hits, query, estimatedTotalHits: hits.length } });
  });

// Search.vue renders the trigger button and registers the Cmd+K handler in the same
// component, so a visible button means the listener is attached. Pressing before
// hydration is a silent no-op, which is a race, not a failure.
const openSearch = async (page: Page) => {
  await expect(page.getByRole('button', { name: /search/i })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByPlaceholder('Search ...')).toBeVisible();
};

test('home page renders and Get Started reaches the default version', async ({ page }) => {
  const consoleMessages = watchConsole(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.getByRole('link', { name: /get started/i }).click();
  await expect(page).toHaveURL(/\/2\.0\/$/);

  expect(consoleMessages).toEqual([]);
});

test('search returns results and selecting one navigates to its anchor', async ({ page }) => {
  const consoleMessages = watchConsole(page);
  await stubSearch(page);

  await page.goto('/2.0/');
  await openSearch(page);
  await page.getByPlaceholder('Search ...').fill('kaiju');

  const options = page.getByRole('option');
  await expect(options).toHaveCount(2);
  await expect(page.getByText('The Blue Beam')).toBeVisible();

  await options.first().click();
  await expect(page).toHaveURL(/\/demo\/the-atomic-breath#the-blue-beam$/);

  expect(consoleMessages).toEqual([]);
});

// Regression: `minLength` was never declared, so the empty state could not render;
// and the effect only ever wrote `filteredResults`, so a zero-hit query left the
// previous results on screen. Both shipped from the initial commit.
test('a query with no matches clears stale results and shows the empty state', async ({ page }) => {
  const consoleMessages = watchConsole(page);
  await stubSearch(page);

  await page.goto('/2.0/');
  await openSearch(page);

  const input = page.getByPlaceholder('Search ...');
  await input.fill('kaiju');
  await expect(page.getByRole('option')).toHaveCount(2);

  await input.fill('zzzxqvwk');
  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(page.getByText('No results found')).toBeVisible();

  expect(consoleMessages).toEqual([]);
});

// Unstubbed. This is the one that catches client/server API drift — the kind of
// break a stub happily sleeps through, like the 0.50 MeiliSearch -> Meilisearch rename.
test('the live Meilisearch index answers', async ({ page }) => {
  test.skip(!process.env.SEARCH_HOST || !process.env.SEARCH_KEY, 'no live Meilisearch configured');

  const consoleMessages = watchConsole(page);

  await page.goto('/2.0/');
  await openSearch(page);
  await page.getByPlaceholder('Search ...').fill('godzilla');

  await expect(page.getByRole('option').first()).toBeVisible();

  expect(consoleMessages).toEqual([]);
});
