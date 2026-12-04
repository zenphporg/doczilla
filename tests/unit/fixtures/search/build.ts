// Renders the fixture pages through the real Doczilla config and theme, then keeps
// only the HTML: the scraper's unit tests read it, and nothing else of the build
// matters to them. Run with `bun run fixtures:search` after changing a fixture page,
// the theme or the markdown config; the output is committed.
//
// The output is normalised so that a rebuild with nothing changed rewrites nothing:
// asset hashes, the page hash map and the random code-group ids differ on every build
// but mean nothing to search. Markup is otherwise left exactly as rendered.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vitepress';

const root = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(root, '.build');
const htmlDir = path.join(root, 'html');

const htmlFiles = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const full = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        return entry.name === 'assets' ? [] : htmlFiles(full);
      }

      return entry.name.endsWith('.html') ? [full] : [];
    })
  );

  return nested.flat();
};

/** Replaces each distinct match with `<prefix><n>`, numbered in order of appearance. */
const renumber = (html: string, pattern: RegExp, prefix: string): string => {
  const seen = new Map<string, string>();

  return html.replace(pattern, (match) => {
    if (!seen.has(match)) {
      seen.set(match, `${prefix}${seen.size + 1}`);
    }

    return seen.get(match)!;
  });
};

const normalise = (html: string): string => {
  let out = html
    // /assets/app.B1x_9kQz.js → /assets/app.js (also .lean.js and .css)
    .replace(/(\/assets\/[^"'\s]*?)\.[\w-]{8}((?:\.lean)?\.(?:js|css))/g, '$1$2')
    .replace(/(__VP_HASH_MAP__\s*=\s*JSON\.parse\()"(?:[^"\\]|\\.)*"/, '$1"{}"');

  // Only the attributes a code group writes: a bare /group-\w+/ would also hit
  // Tailwind's group-hover: classes.
  out = renumber(out, /(?<=name=")group-[\w-]{5}(?=")/g, 'group-');
  out = renumber(out, /(?<=(?:id|for)=")tab-[\w-]{7}(?=")/g, 'tab-');

  return out;
};

await build(root);

await rm(htmlDir, { recursive: true, force: true });

for (const file of await htmlFiles(outDir)) {
  const target = path.join(htmlDir, path.relative(outDir, file));

  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, normalise(await readFile(file, 'utf8')));
}

await rm(outDir, { recursive: true, force: true });
await rm(path.join(root, '.vitepress/cache'), { recursive: true, force: true });
