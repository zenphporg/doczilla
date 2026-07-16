import { logWithColor, errorMessage } from './scripts/logger.ts';
import { runPullVersions, runGenerateVersions, runGenerateSidebar, runGenerateIndex } from './scripts/runner.ts';

async function setupDocs() {
  try {
    await runPullVersions();
    await runGenerateVersions();
    await runGenerateSidebar();
    await runGenerateIndex();

    logWithColor('Setup completed successfully.', 'green');
  } catch (error) {
    logWithColor(`Error during setup: ${errorMessage(error)}`, 'red');
  }
}

setupDocs();
