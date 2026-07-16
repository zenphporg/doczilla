import type { Page } from '@playwright/test';

// Vite's dev client is chatty and its noise is not ours to fix. Everything else —
// especially Vue's "[Vue warn]" — is a real defect and must fail the run.
const IGNORED = [/\[vite\]/i, /Download the Vue Devtools/i];

/**
 * Collect console errors/warnings and uncaught page errors for the life of a page.
 * Returns the live array; assert on it at the end of a test.
 */
export const watchConsole = (page: Page): string[] => {
  const messages: string[] = [];

  page.on('console', (message) => {
    const type = message.type();

    if (type !== 'error' && type !== 'warning') {
      return;
    }

    const text = message.text();

    if (!IGNORED.some((pattern) => pattern.test(text))) {
      messages.push(`${type}: ${text}`);
    }
  });

  page.on('pageerror', (error) => {
    messages.push(`pageerror: ${error.message}`);
  });

  return messages;
};
