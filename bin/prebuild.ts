import { logWithColor, errorMessage } from './scripts/logger.ts';
import { runGenerateVersions, runGenerateSidebar, runGenerateIndex } from './scripts/runner.ts';

async function prebuild() {
  try {
    await runGenerateVersions();
    await runGenerateSidebar();
    await runGenerateIndex();

    logWithColor('Prebuild completed successfully.', 'green');
  } catch (error) {
    logWithColor(`Error during prebuild: ${errorMessage(error)}`, 'red');
  }
}

prebuild();
