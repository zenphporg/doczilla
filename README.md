<img src=".github/img/logo.png" />

# Doczilla

A VitePress starter kit for Tailwind enthusiasts.

## Requirements

- Node 26.13 or later
- [bun](https://bun.sh)
- git
- A git repository with your docs: one branch per version, each with a `nav.json` for its sidebar
- Optional: a Meilisearch server, if you want server-side search

## Install

1. Clone and install:

   ```bash
   git clone https://github.com/zenphporg/doczilla.git
   cd doczilla
   bun install
   ```

2. Create your `.env`:

   ```bash
   cp .env.example .env
   ```

   Set `REPO_URL` to your docs repository and `DOC_VERSIONS` to the branches to publish, for
   example `["1.0", "2.0"]`, or `["1.x", "2.x"]` for docs versioned by major only. Leave `SEARCH_TYPE=local` unless you use Meilisearch.

3. Pull your docs and generate the sidebar and version list:

   ```bash
   bun run setup
   ```

4. Build once, so search has an index:

   ```bash
   bun run build
   ```

5. Start the dev server:

   ```bash
   bun run dev
   ```

## Everyday commands

| Command             | What it does                                                        |
| ------------------- | ------------------------------------------------------------------- |
| `bun run dev`       | Dev server. Search uses the index from the last build.              |
| `bun run build`     | Build the site into `dist/` and build the search index.             |
| `bun run preview`   | Serve `dist/` locally.                                              |
| `bun run pull:docs` | Re-clone your docs. Anything edited under `src/<version>/` is lost. |
| `bun run test`      | End-to-end tests.                                                   |
| `bun run test:unit` | Unit tests.                                                         |

## Search

The build reads every built page and writes one index file per version to `dist/search/`.
Readers search the version they are reading by default, and can tick "All versions".

**Local search** (`SEARCH_TYPE=local`) needs nothing else. The browser loads the index file for
the current version.

**Meilisearch** (`SEARCH_TYPE=meilisearch`):

1. In `.env`, set `SEARCH_HOST`, `INDEX_NAME`, `ADMIN_KEY` (used by the build to push) and
   `SEARCH_KEY` (a search-only key, shipped to the browser).
2. Run `bun run build`. It creates the index and its settings, and after that it sends only
   the sections that changed.

The build fails if search fails. The webhook deploy (below) builds into a staging folder and only replaces the live site once the whole build, search included, has succeeded.

To check a running site for broken links: `bun run scrape --url https://your-site.example`.
This works on `bun run preview` or a deployed site, not on the dev server.

## Deploy

The site is static: upload `dist/`.

To rebuild automatically when your docs change:

1. On the server, run the install steps above.
2. Start the webhook listener from the repo root: `node server.ts`. It listens on port 3333.
3. Point your docs repository's webhook at `POST http://<server>:3333/webhook`.

Each webhook call installs dependencies, re-pulls the docs and rebuilds. The endpoint has no
authentication, so keep port 3333 off the public internet or put it behind a proxy that checks
the request.
