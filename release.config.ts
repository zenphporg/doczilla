import type { Options } from 'semantic-release';

/**
 * Loaded by semantic-release through cosmiconfig, which resolves `release.config.ts`
 * and transpiles it with the `typescript` package (see its `.ts` loader). This runs in
 * CI under node:21.7.1, which cannot strip types itself — cosmiconfig does the work, so
 * the Node floor in `engines` does not apply here.
 */

/** The subset of a conventional-changelog commit this config touches. */
interface Commit {
  type?: string | null;
  scope?: string | null;
  subject?: string | null;
  hash?: string | null;
  shortHash?: string;
  references: { issue: string }[];
}

/** The writer context conventional-changelog hands to `transform`. */
interface WriterContext {
  repository?: string;
  host?: string;
  owner?: string;
  repoUrl?: string;
}

const commitAnalyzerOptions = {
  preset: 'conventionalcommits',
  releaseRules: [
    { type: 'breaking', release: 'major' },
    { type: 'feat', release: 'minor' },
    { type: 'fix', release: 'patch' },
    { type: 'refactor', release: 'patch' },
    { type: 'docs', release: 'patch' },
    { type: 'task', release: 'patch' },
    { type: 'wip', release: false },
    { type: 'chore', release: false },
    { scope: 'style', release: false },
    { scope: 'test', release: false },
  ],
  parserOpts: {
    noteKeywords: [],
  },
};

const releaseNotesGeneratorOptions = {
  writerOpts: {
    transform: (commit: Commit, context: WriterContext) => {
      const issues: string[] = [];

      // Honest about the miss: an unrecognised type maps to undefined, which is what
      // makes conventional-changelog drop the commit from the notes entirely.
      const types: Record<string, string | undefined> = {
        breaking: 'Breaking',
        feat: 'Features',
        fix: 'Bug Fixes',
        refactor: 'Code Refactoring',
        docs: 'Documentation',
        task: 'Basic Daily Tasks',
        wip: 'Work in Progress',
        chore: 'Maintenance',
        style: 'Code Style Adjustments',
        test: 'Code Testing',
      };

      commit.type = commit.type ? types[commit.type] : undefined;

      if (typeof commit.hash === 'string') {
        commit.shortHash = commit.hash.substring(0, 7);
      }

      if (typeof commit.subject === 'string') {
        let url = context.repository ? `${context.host}/${context.owner}/${context.repository}` : context.repoUrl;
        if (url) {
          url = `${url}/issues/`;
          // Issue URLs.
          commit.subject = commit.subject.replace(/#([0-9]+)/g, (_, issue) => {
            issues.push(issue);
            return `[#${issue}](${url}${issue})`;
          });
        }
        if (context.host) {
          // User URLs.
          commit.subject = commit.subject.replace(/\B@([a-z0-9](?:-?[a-z0-9/]){0,38})/g, (_, username) => {
            if (username.includes('/')) {
              return `@${username}`;
            }

            return `[@${username}](${context.host}/${username})`;
          });
        }
      }

      // remove references that already appear in the subject
      commit.references = commit.references.filter((reference) => {
        if (issues.indexOf(reference.issue) === -1) {
          return true;
        }

        return false;
      });

      return commit;
    },
  },
};

export default {
  debug: true,
  branches: ['+([0-9])?(.{+([0-9]),x}).x', 'main'],
  repositoryUrl: 'https://gitlab.com/zenphp/doczilla',
  // `satisfies` rather than an annotation: it checks the shape without widening
  // `plugins` to PluginSpec[], which would lose the per-plugin option types.

  plugins: [
    ['@semantic-release/commit-analyzer', commitAnalyzerOptions],
    ['@semantic-release/release-notes-generator', releaseNotesGeneratorOptions],
    [
      '@semantic-release/changelog',
      {
        changelogFile: 'CHANGELOG.md',
        changelogTitle: '# Release Notes',
      },
    ],
    [
      '@semantic-release/git',
      {
        assets: ['CHANGELOG.md'],
      },
    ],
    [
      '@semantic-release/gitlab',
      {
        publish: true,
      },
    ],
  ],
} satisfies Options;
