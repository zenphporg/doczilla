// Search end to end, against the search fixture site (tests/e2e/support/search-site.ts):
// built, scraped and served. Runs once per provider project in playwright.config.ts, so
// both boxes must behave the same: the index and the result list are shared.
import { test, expect, type Page } from '@playwright/test';
import { watchConsole } from './support/console';

// Search.vue renders the button and registers Cmd+K in the same component, so a visible
// button means the handler is attached.
const search = async (page: Page, text: string) => {
  await expect(page.getByRole('button', { name: /search/i })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');

  const input = page.getByPlaceholder('Search ...');

  await expect(input).toBeVisible();
  await input.fill(text);

  return page.getByRole('option');
};

const headingOf = (option: ReturnType<Page['getByRole']>) => option.getByRole('heading', { level: 3 });

test('a section heading query returns that section first, with its breadcrumb', async ({ page }) => {
  const consoleMessages = watchConsole(page);

  await page.goto('/9.0/');
  const options = await search(page, 'Verifying');

  await expect(headingOf(options.first())).toHaveText('Verifying');
  await expect(options.first().getByTestId('search-breadcrumb')).toHaveText(
    'Getting Started › Fixture Home › Installation'
  );

  expect(consoleMessages).toEqual([]);
});

test('text that only exists inside a ::: tip is found, and highlighted', async ({ page }) => {
  await page.goto('/9.0/');
  const options = await search(page, 'cobblestone');

  await expect(headingOf(options.first())).toHaveText('Built-in containers');
  await expect(options.first().locator('mark')).toHaveText(/cobblestone/i);
});

test('text that only exists inside a code block is found', async ({ page }) => {
  await page.goto('/9.0/');
  const options = await search(page, 'kingfisher');

  await expect(headingOf(options.first())).toHaveText('Highlighted lines');
});

test('choosing a result lands on the element whose id is its anchor', async ({ page }) => {
  const consoleMessages = watchConsole(page);

  await page.goto('/9.0/containers');
  const options = await search(page, 'tourmaline');

  await expect(headingOf(options.first())).toHaveText('Verifying');
  await options.first().click();

  await expect(page).toHaveURL(/\/9\.0\/#verifying$/);
  await expect(page.locator('h3#verifying')).toBeVisible();

  expect(consoleMessages).toEqual([]);
});

test('search is scoped to the page’s version until "All versions" is on', async ({ page }) => {
  await page.goto('/9.0/');
  const options = await search(page, 'samphire');

  await expect(page.getByTestId('search-scope')).toContainText('Searching v9.0');
  await expect(page.getByText('No results found')).toBeVisible();
  await expect(options).toHaveCount(0);

  await page.getByLabel('All versions').check();

  await expect(headingOf(options.first())).toHaveText('Demo section');
  await expect(options.first()).toContainText('vdemo');
});

test('a non-numeric version directory scopes the same way', async ({ page }) => {
  await page.goto('/demo/');
  const options = await search(page, 'quillwort');

  await expect(page.getByTestId('search-scope')).toContainText('Searching vdemo');
  await expect(page.getByText('No results found')).toBeVisible();

  await page.getByLabel('All versions').check();
  await expect(headingOf(options.first())).toHaveText('Installation');
});

test('a major-only version directory (8.x) scopes the same way', async ({ page }) => {
  await page.goto('/8.x/');
  let options = await search(page, 'butterbur');

  await expect(page.getByTestId('search-scope')).toContainText('Searching v8.x');
  await expect(headingOf(options.first())).toHaveText('Major detail');

  await page.goto('/9.0/');
  options = await search(page, 'butterbur');

  await expect(page.getByText('No results found')).toBeVisible();
  await page.getByLabel('All versions').check();
  await expect(headingOf(options.first())).toHaveText('Major detail');
  await expect(options.first()).toContainText('v8.x');
});

test('pages kept out of the index never appear', async ({ page }) => {
  await page.goto('/9.0/');
  // rosebay is only on readme.md, which search-meta.ts marks docsearch:index=false.
  const options = await search(page, 'rosebay');

  await page.getByLabel('All versions').check();
  await expect(page.getByText('No results found')).toBeVisible();
  await expect(options).toHaveCount(0);
});

// Keyboard: the footer promises Enter to select and arrows to navigate.
test('Enter right after typing opens the top result', async ({ page }) => {
  await page.goto('/9.0/containers');
  await search(page, 'tourmaline');
  await expect(page.getByRole('option').first()).toBeVisible();

  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/9\.0\/#verifying$/);
});

test('arrows move the highlight and Enter opens the highlighted result', async ({ page }) => {
  await page.goto('/9.0/containers');
  const options = await search(page, 'options');

  await expect(options.nth(1)).toBeVisible();
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');

  await page.keyboard.press('ArrowDown');
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'false');

  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/9\.0\/#options(-1)?$/);
});

test('changing the scope after arrowing to a result does not navigate', async ({ page }) => {
  await page.goto('/9.0/containers');
  const options = await search(page, 'samphire');

  await expect(page.getByText('No results found')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.getByLabel('All versions').click();

  await expect(headingOf(options.first())).toHaveText('Demo section');
  await expect(page).toHaveURL(/\/9\.0\/containers$/);

  await page.getByPlaceholder('Search ...').fill('tourmaline');
  await page.keyboard.press('ArrowDown');
  await page.getByLabel('All versions').click();

  await expect(page).toHaveURL(/\/9\.0\/containers$/);
  await expect(page.getByTestId('search-scope')).toContainText('Searching v9.0');
});
