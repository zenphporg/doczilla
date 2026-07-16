import { test, expect } from '@playwright/test';
import { watchConsole } from './support/console.js';

// Covers Doc/Sidebar.vue. Its entries are a union — a group with `items`, or a bare
// link — and the two branches build `link` differently (nested items get withBase()
// applied per item; a bare entry gets it applied to itself). Typechecking can't tell
// us the right branch runs, so assert against the rendered nav.

test('the sidebar renders grouped links that navigate within the version', async ({ page }) => {
  const consoleMessages = watchConsole(page);

  await page.goto('/2.0/');

  const nav = page.locator('nav').first();
  await expect(nav.getByText('Introduction')).toBeVisible();

  // Group children render as links, and withBase() has prefixed each with its version.
  const uiHelpers = nav.getByRole('link', { name: 'UI Helpers' });
  await expect(uiHelpers).toHaveAttribute('href', '/2.0/ui-helpers');

  await uiHelpers.click();
  await expect(page).toHaveURL(/\/2\.0\/ui-helpers$/);

  expect(consoleMessages).toEqual([]);
});

test('the sidebar tracks the version in the path', async ({ page }) => {
  const consoleMessages = watchConsole(page);

  await page.goto('/1.0/');

  // Same nav.json shape, different version dir: links must follow the path segment,
  // not the configured default version.
  const nav = page.locator('nav').first();
  await expect(nav.getByRole('link', { name: 'UI Helpers' })).toHaveAttribute('href', '/1.0/ui-helpers');

  expect(consoleMessages).toEqual([]);
});
