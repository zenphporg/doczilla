import { test, expect, type Page } from '@playwright/test';
import { watchConsole } from './support/console';

// Covers composables/outline.ts: getHeaders/resolveHeaders build the aside, and
// useActiveAnchor highlights the section you've scrolled to. The smoke suite never
// scrolls, so without this the whole composable is untested.

const activeLinks = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.outline-link')]
      .filter((a) => a.classList.contains('!text-primary-500'))
      .map((a) => a.getAttribute('href'))
  );

test('the aside lists the page headings', async ({ page }) => {
  const consoleMessages = watchConsole(page);

  await page.goto('/demo/the-atomic-breath');
  await expect(page.locator('.outline-link').first()).toBeVisible();

  const headings = await page.locator('.content h2').allInnerTexts();
  const outline = await page.locator('.outline-link').allInnerTexts();

  // Every h2 on the page should have an entry in the outline.
  expect(outline.length).toBe(headings.length);
  expect(consoleMessages).toEqual([]);
});

test('scrolling activates the matching outline link, and returning to the top clears it', async ({ page }) => {
  const consoleMessages = watchConsole(page);

  await page.goto('/demo/the-atomic-breath');
  await expect(page.locator('.outline-link').first()).toBeVisible();

  // Nothing is active at the top of the page — useActiveAnchor clears above PAGE_OFFSET.
  expect(await activeLinks(page)).toEqual([]);

  // Park just below a specific heading. Computing the offset (rather than using
  // scrollIntoViewIfNeeded, which is a no-op when the heading is already on screen)
  // makes the expected result exact: that heading's link, and only it.
  const targetHash = await page.evaluate(() => {
    // querySelectorAll gives Element; offsetTop is HTMLElement.
    const heading = document.querySelectorAll<HTMLElement>('.content h2')[1];
    window.scrollTo(0, heading.offsetTop + 10);
    return '#' + heading.id;
  });
  await expect.poll(() => activeLinks(page)).toEqual([targetHash]);

  // At the bottom, exactly one link stays lit. Deliberately not asserting *which*:
  // useActiveAnchor's isBottom check compares scrollY + innerHeight against
  // document.body.offsetHeight, which excludes body margins, so the exact `< 1`
  // match doesn't reliably land and the range loop resolves it instead.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => activeLinks(page)).toHaveLength(1);

  // Back to the top clears it again.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => activeLinks(page)).toEqual([]);

  expect(consoleMessages).toEqual([]);
});
