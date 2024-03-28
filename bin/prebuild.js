import { generateVersions } from './versionBuilder.js';
import { generateSidebar } from './sidebarBuilder.js';
import { generateIndex } from './searchBuilder.js';
import { logWithColor } from './logger.js';

async function prebuild() {
  try {
    await generateVersions();
    await generateSidebar();
    await generateIndex();

    logWithColor('Prebuild completed successfully.', 'green');
  } catch (error) {
    logWithColor(`Error during prebuild: ${error.message}`, 'red');
  }
}

prebuild();
