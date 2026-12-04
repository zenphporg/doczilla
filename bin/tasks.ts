import { parseArgs } from 'node:util';
import { ensureThemeData } from './scripts/bootstrap.ts';
import { scrape } from './scripts/scraper/index.ts';
import { logWithColor, errorMessage } from './scripts/logger.ts';

// Before runner.ts is loaded: it reaches the site config, which needs these files.
ensureThemeData();

const { runPullVersions, runGenerateVersions, runGenerateSidebar } = await import('./scripts/runner.ts');

const task = process.argv[2]; // Get the task name from command-line arguments

switch (task) {
  case 'pull':
    await runPullVersions();
    break;
  case 'versions':
    await runGenerateVersions();
    break;
  case 'sidebar':
    await runGenerateSidebar();
    break;
  case 'scrape': {
    // scrape [--dist <dir>] [--url <origin>] [--out <dir>] [--push]
    const { values } = parseArgs({
      args: process.argv.slice(3),
      options: {
        dist: { type: 'string' },
        url: { type: 'string' },
        out: { type: 'string' },
        push: { type: 'boolean', default: false },
      },
    });

    try {
      await scrape(values);
    } catch (error) {
      logWithColor(`Search index failed: ${errorMessage(error)}`, 'red');
      process.exitCode = 1;
    }
    break;
  }
  default:
    console.error(`Unknown task: ${task}`);
    process.exitCode = 1;
}
