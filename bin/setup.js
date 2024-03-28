import { exec } from 'child_process';
import { promisify } from 'util';
import { generateVersions } from './versionBuilder.js';
import { generateSidebar } from './sidebarBuilder.js';
import { generateIndex } from './searchBuilder.js';
import { logWithColor } from './logger.js';
import { pullVersions } from './pullVersions.js';

const execAsync = promisify(exec);

async function setupDocs() {
  try {
    await pullVersions();
    await generateVersions();
    await generateSidebar();
    await generateIndex();

    logWithColor('Setup completed successfully.', 'green');
  } catch (error) {
    logWithColor(`Error during setup: ${error.message}`, 'red');
  }
}

setupDocs();
