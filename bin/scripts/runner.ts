import 'dotenv/config';
import { promises as fs } from 'fs';
import path from 'path';
import siteConfig from '../../.vitepress/config.ts';
import { generateVersions } from './versionBuilder.ts';
import { generateSidebar } from './sidebarBuilder.ts';
import { generateIndex } from './searchBuilder.ts';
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
      generateVersions();
    }
  } catch (error) {
    logWithColor(`Error reading the directory: ${errorMessage(error)}`, 'red');
  }
};

const runGenerateSidebar = async () => {
  await generateSidebar();
};

const runGenerateIndex = async () => {
  if (siteConfig.themeConfig?.search.provider === 'meilisearch') {
    if (process.env.SEARCH_HOST && process.env.ADMIN_KEY) {
      await generateIndex();
    } else {
      logWithColor('Either switch your search provider to local or set the required keys in your .env file.', 'red');
    }
  } else {
    await generateIndex();
  }
};

export { runPullVersions, runGenerateVersions, runGenerateSidebar, runGenerateIndex };
