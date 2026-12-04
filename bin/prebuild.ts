import { logWithColor, errorMessage } from './scripts/logger.ts';
import { ensureThemeData } from './scripts/bootstrap.ts';

// Before runner.ts is loaded: it reaches the site config, which needs these files.
ensureThemeData();

const { runGenerateVersions, runGenerateSidebar } = await import('./scripts/runner.ts');

async function prebuild() {
  try {
    await runGenerateVersions();
    await runGenerateSidebar();

    logWithColor('Prebuild completed successfully.', 'green');
  } catch (error) {
    logWithColor(`Error during prebuild: ${errorMessage(error)}`, 'red');
    process.exitCode = 1;
  }
}

prebuild();
