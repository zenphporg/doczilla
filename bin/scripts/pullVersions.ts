import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { fileURLToPath } from 'url';
import { logWithColor } from './logger.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_URL = process.env.REPO_URL || null;

// Parsed lazily: this module is imported by runner.js for every task, including
// those that run with no docs repo configured.
const parseDocVersions = () => {
  const raw = process.env.DOC_VERSIONS;

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    logWithColor(`DOC_VERSIONS is not valid JSON: ${raw}`, 'red');
    throw new Error('DOC_VERSIONS is not valid JSON');
  }
};

const cloneOrUpdate = (version: string) => {
  return new Promise<string>((resolve, reject) => {
    const versionDir = path.join(__dirname, '../../src', version);

    if (fs.existsSync(versionDir)) {
      logWithColor(`Removing and recloning ${version}...`, 'yellow');
      exec(`rm -rf "${versionDir}"`, (rmError) => {
        if (rmError) {
          logWithColor(`Error removing ${version} directory: ${rmError}`, 'red');
          reject(rmError);
          return;
        }

        exec(
          `git clone --single-branch --branch ${version} ${REPO_URL} "${versionDir}" && rm -rf "${versionDir}/.github"`,
          (cloneError, stdout, stderr) => {
            if (cloneError) {
              logWithColor(`Error cloning ${version}: ${cloneError}`, 'red');
              reject(cloneError);
              return;
            }
            logWithColor(`${version} cloned successfully.`, 'green');
            resolve(stdout);
          }
        );
      });
    } else {
      logWithColor(`Cloning ${version}...`, 'yellow');
      exec(
        `git clone --single-branch --branch ${version} ${REPO_URL} "${versionDir}" && rm -rf "${versionDir}/.github"`,
        (error, stdout, stderr) => {
          if (error) {
            logWithColor(`Error cloning ${version}: ${error}`, 'red');
            reject(error);
            return;
          }
          logWithColor(`${version} cloned successfully.`, 'green');
          resolve(stdout);
        }
      );
    }
  });
};

const pullVersions = async () => {
  if (!REPO_URL) {
    logWithColor('No repository URL is set in your env file.', 'red');
    throw new Error('Repository URL is not set');
  }

  const docVersions = parseDocVersions();

  if (docVersions.length === 0) {
    logWithColor('No doc versions are set in your env file.', 'red');
    throw new Error('DOC_VERSIONS is not set');
  }

  try {
    await Promise.all(docVersions.map(cloneOrUpdate));
  } catch (error) {
    logWithColor('Error during pulling versions', 'red');
    throw error;
  }
};

export { pullVersions };
