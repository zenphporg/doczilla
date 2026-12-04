import { logWithColor, errorMessage } from './scripts/logger.ts';
import { ensureThemeData } from './scripts/bootstrap.ts';

// Before runner.ts is loaded: it reaches the site config, which needs these files.
ensureThemeData();

const { runPullVersions, runGenerateVersions, runGenerateSidebar } = await import('./scripts/runner.ts');

async function setupDocs() {
  try {
    await runPullVersions();
    await runGenerateVersions();
    await runGenerateSidebar();

    logWithColor('Setup completed successfully.', 'green');
  } catch (error) {
    logWithColor(`Error during setup: ${errorMessage(error)}`, 'red');
    process.exitCode = 1;
  }
}

setupDocs();
