import 'dotenv/config';
import { promises as fs } from 'fs';
import path from 'path';
import { generateVersions } from './versionBuilder.ts';
import { generateSidebar } from './sidebarBuilder.ts';
import { logWithColor, errorMessage } from './logger.ts';
import { pullVersions } from './pullVersions.ts';

const runPullVersions = async () => {
  if (process.env.REPO_URL && process.env.DOC_VERSIONS) {
    await pullVersions();
  }
};

const runGenerateVersions = async () => {
  const dirPath = path.join(process.cwd(), './src');

  try {
    const files = await fs.readdir(dirPath, { withFileTypes: true });
    const hasOtherDirectories = files.some((dirent) => dirent.isDirectory() && dirent.name !== 'public');

    if (hasOtherDirectories) {
      await generateVersions();
    }
  } catch (error) {
    logWithColor(`Error reading the directory: ${errorMessage(error)}`, 'red');
  }
};

const runGenerateSidebar = async () => {
  await generateSidebar();
};

export { runPullVersions, runGenerateVersions, runGenerateSidebar };
