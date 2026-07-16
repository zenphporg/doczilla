# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Doczilla is a VitePress starter kit with a fully custom Tailwind theme (it does not extend VitePress's default theme). Docs content is **not authored in this repo** — it is cloned in from a separate git repository, one directory per version.

**The project is mid-rebuild.** [.claude/plans/roadmap.md](.claude/plans/roadmap.md) is the plan and carries a Status section at the top — read it before starting work, and tick items off as they land. It records what is done, what is in flight, and the decisions already settled (keep the existing components; no shadcn; TypeScript pinned to 5.x).

Project-scoped Claude config lives in [.claude/](.claude/README.md): `plans/` for long-lived plans, `skills/` for repeatable procedures (e.g. `convert-component-to-ts`, the Stage 2.4 loop).

## Commands

This project uses **bun**. Note that `.gitignore` lists `bun.lock`, so the lockfile is not tracked.

```bash
bun install
bun run setup          # clone doc versions from REPO_URL, then generate versions/sidebar/search index
bun run dev            # vitepress dev
bun run build          # runs prebuild automatically, then vitepress build -> ./dist
bun run preview        # serve ./dist
bun run fix            # prettier via lint-staged
bun run typecheck      # vue-tsc --noEmit over .vitepress/, bin/ and tests/
bun run test           # playwright e2e (also test:e2e, test:e2e:ui)
```

Run `typecheck`, `test` and `build` from the **repo root** — `playwright test` finds no tests from a
subdirectory, while `vue-tsc` walks up for `tsconfig.json` and passes anywhere, so a stale `cd` gives
you one real failure and one false pass.

Generator tasks (all wrap `bin/tasks.ts`, each independently runnable, and each commonly invoked directly as `node ./bin/tasks.ts <task>`):

```bash
bun run pull:docs      # git clone each DOC_VERSIONS branch of REPO_URL into src/<version>
bun run build:versions # scan src/ -> .vitepress/theme/data/versions.js
bun run build:sidebar  # read each src/*/nav.json -> .vitepress/theme/data/sidebar.js
bun run build:search   # crawl src/**/*.md -> .vitepress/theme/data/search.json (+ push to Meilisearch)
```

`prebuild` runs versions → sidebar → search. Bun honors npm's `pre*` lifecycle hook, so it fires automatically before `build`. `setup` is prebuild plus `pull:docs` first.

There is no linter beyond Prettier. Tests are Playwright e2e under `tests/e2e/` — deliberately kept out
of the source tree.

### bin/ is TypeScript, run through Node's native type stripping

`bin/**/*.ts` is executed directly by `node` — no build step, no ts-node. Two consequences:

- **Node ≥ 22.18 is required** (`engines` pins it). The deploy host runs `bin/webhook.sh` → `npm run build`
  → `prebuild`, so a downlevel Node there breaks production rebuilds with no local signal. `.gitlab-ci.yml`
  still pins `node:21.7.1`, but that job only runs `semantic-release` and never touches the build path.
- **Type stripping does not rewrite import specifiers.** Local imports must name the real file —
  `from './logger.ts'`, not `'./logger.js'`. `tsconfig.json` sets `allowImportingTsExtensions` for this.
  Imports of genuine `.js` files (e.g. `../../.vitepress/config.js`) keep their real extension.

`bin/defaultColors.js` stays `.js` on purpose: it is consumed by `tailwind.config.js` through PostCSS's
own loader, which is not the `node` type-stripping path.

`searchBuilder.ts` and `sidebarBuilder.ts` import their record types (`SearchRecord`, `SidebarEntry`) from
`.vitepress/theme/types.ts`, so the generator and the theme share one contract. `import type` is erased, so
node never resolves the `@/` alias at runtime.

## Content pipeline

`src/` is generated, not hand-edited. `pullVersions.ts` deletes and re-clones `src/<version>` for every entry in `DOC_VERSIONS`, so **any manual edit under `src/<version>/` is destroyed on the next `pull:docs`**. Edit the upstream docs repo instead. `src/public/` and `src/demo/` are committed and are not touched by the puller.

Three files under `.vitepress/theme/data/` are **build artifacts that are committed to git**. Never edit them by hand — regenerate:

| File          | Generated from                                  | By                  |
| ------------- | ----------------------------------------------- | ------------------- |
| `versions.js` | directory names in `src/` matching `^\d+\.\d+$` | `versionBuilder.ts` |
| `sidebar.js`  | `src/<dir>/nav.json` in each content dir        | `sidebarBuilder.ts` |
| `search.json` | `##` sections of every `src/**/*.md`            | `searchBuilder.ts`  |

`.vitepress/config.js` imports `versions.js` and `sidebar.js` at module load and derives `defaults.version` as the highest version string. Because `runner.ts` and `sidebarBuilder.ts` also import `config.js`, adding a top-level side effect to the config will run during generation too.

### nav.json

A content directory only gets a sidebar if it contains `nav.json`. Links inside it are relative to the directory (`""` means the index page); `sidebarBuilder.ts` prefixes `/<dir>/` and appends `.html` when `cleanUrls` is false.

### Search index

`searchBuilder.ts` splits each markdown file at `##` headings and emits one record per section: `id, title, category, version, header, slug, content, url`. **Frontmatter `title` and `category` drive the search result grouping** — pages without them show as "Untitled"/"Uncategorized". Frontmatter `tags` is _not_ indexed, despite being present in the demo content. `processContent` strips code fences, `:::` containers, Vue tags, and `[[toc]]` before indexing.

## Search providers

`SEARCH_TYPE` in `.env` must be exactly `local` or `meilisearch`; it flows into `themeConfig.search.provider`.

- **local** — `search.json` is bundled into the client and queried with Fuse.js (`LocalSearchBox.vue`).
- **meilisearch** — `meiliBuilder.ts` wipes and re-pushes the index at build time using `ADMIN_KEY`; the browser queries it with the public `SEARCH_KEY` (`MeilisearchBox.vue`).

`Doc/Search.vue` picks the box via VitePress's compile-time `__VP_LOCAL_SEARCH__` flag, so switching providers requires a rebuild, not just a config change. `runner.ts` refuses to build the index if the provider is `meilisearch` but `SEARCH_HOST`/`ADMIN_KEY` are missing.

Things to know when the Meilisearch push misbehaves:

- **Failures are non-fatal.** `generateIndex` and `indexSearchData` catch, log red, and return. `build:search` exits 0 regardless, so `bun run build` will happily ship a site pointing at a stale index. `search.json` is always written to disk first — only the push is skipped.
- **The real error is nested.** The client wraps transport failures as `MeilisearchRequestError` → `TypeError("fetch failed")` → `Error` carrying the actual `code`. `describeError` in `meiliBuilder.ts` walks `error.cause` to find it, which is why you get `(ECONNREFUSED)` / `(DEPTH_ZERO_SELF_SIGNED_CERT)` rather than a bare `fetch failed`. Don't read `error.code` off the top-level error — it's undefined there.
- **Don't use `error.constructor.name`** to identify client errors; the bundle is minified and it reports `"a"`. Use `error.name`.

The client is `Meilisearch` — note the lowercase `s`. Versions before 0.50 exported `MeiliSearch`, so older snippets found online will throw `does not provide an export named 'MeiliSearch'`.

`httpsAgent` is not a supported constructor option — the package ignores it entirely, so `rejectUnauthorized: false` would be a no-op that only _looks_ like TLS is handled.

### Private CA (ServBay)

`SEARCH_HOST` is a local ServBay domain served under a private CA (`ServBay User CA - ECC Root` → `… ECC Intermediate` → leaf). That root is trusted in the macOS system keychain, and `tls.getCACertificates('system')` reports it — but Node does **not** reliably use it, and `build:search` then fails with `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`. The failure is environment-dependent: the same node binary (same inode, same version, no TLS env vars set) verifies the host from some shells and not others. The root cause is unresolved.

The reliable fix is to bypass the keychain and name the CA explicitly. `NODE_EXTRA_CA_CERTS` populates Node's `extra` store, which is always consulted. Both root **and** intermediate are required — the root alone cannot bridge the chain:

```bash
cat /Applications/ServBay/ssl/private/ServBay-Private-CA-ECC-{Root,Intermediate}.crt > ~/.servbay-user-ca.crt
export NODE_EXTRA_CA_CERTS=~/.servbay-user-ca.crt   # add to ~/.zshrc to persist
```

It is read when node starts, so `.env` cannot supply it — dotenv runs too late. Do not bake the path into a `package.json` script: the deploy host has no ServBay. Regenerate the bundle if ServBay ever reissues its CA. `meiliBuilder.ts` prints this recipe automatically on any cert-related failure.

To debug a recurrence, compare `tls.getCACertificates('system' | 'extra')` and the `fetch` result **from inside the same process** — a bare `node -e` can report a healthy store while the failing run does not.

## Theme

Entry is `.vitepress/theme/index.js` → `layouts/LayoutController.vue`, which switches on `frontmatter.layout` (`home` / `maintenance` / default `doc`) to pick a layout under `components/{Home,Doc,Maintenance}/`.

**Everything is imported explicitly.** There is no auto-import: `unplugin-auto-import` and `unplugin-vue-components` were removed, so `ref`, `computed`, `useData`, `withBase`, Headless UI components, and the local composables all need real import statements. If a symbol is undefined at runtime, the import is simply missing — there is no build-time injection to look for.

Import order in the theme, external to local: `vue` → `vitepress` → `@vueuse/core` → `@headlessui/vue` → `composable` → `@/components/…`.

Composables are imported from the `composable` alias (`import { useVersion } from 'composable'`), which resolves to `composables/index.ts`. Adding one now means exporting it from that file and nothing else — it used to also require registering the name in `vite.config.js`, and those two lists silently drifting was a real hazard.

Note `vitepress`'s client symbols (`useData`, `useRouter`, `withBase`, `onContentUpdated`) are not reachable from Node — importing `vitepress` in a node script gets the config API instead. That only matters for tooling that introspects the package, not for components.

Aliases: `@` → `.vitepress/theme/`, `composable` → `.vitepress/theme/composables/index.ts`.

Version state lives in `useVersion()` and persists to `localStorage.currentVersion`; the version is inferred from the first path segment.

### TypeScript in the theme

The theme, its composables, and `bin/` are TypeScript under `strict`. `bun run typecheck` must be clean.

- **`useData` takes the theme generic.** Always `useData<ThemeConfig>()`, never bare — bare types
  `theme.value` as `any` and silently defeats the point. `LayoutController.vue` is the one exception: it
  destructures only `frontmatter`, so the generic buys nothing.
- **`defineProps` / `defineEmits` are compiler macros — never import them.** Importing them from `vue`
  compiles but breaks the macro transform.
- `ThemeConfig` in `.vitepress/theme/types.ts` describes what `config.js` actually guarantees, not a
  defensive superset. `defaults.version`/`defaults.page` and `search.options` are required because config.js
  always sets them (`defaultVersion` falls back to `'main'`). `githubUrl` and `editLink` are optional because
  the theme reads them but config.js never sets them. Widening a field back to optional to silence an error
  pushes a `?.` into every consumer — fix the config or the component instead.
- Sidebar entries are a union (`SidebarEntry = SidebarGroup | SidebarItem`): `sidebarBuilder.ts` copies
  `nav.json` through as-is and only prefixes `link` on nested `items`, so a bare top-level link reaches the
  theme **unprefixed**. Narrow with `'items' in entry` rather than truthiness.
- `composables/sidebar.ts` and `prev-next.ts` import `isActive` from `./outline` directly, not via the
  `composable` barrel — the barrel would create an import cycle.

### Styling

Tailwind with `darkMode: 'selector'`. Colors are LCH channel triplets held in CSS custom properties (`base.css`) and consumed via `lch(var(--color-x) / <alpha-value>)` in `tailwind.config.js`, so `primary`/`secondary`/`accent` are themeable at runtime. Prose styling is hand-written `@apply` rules under `.content` in `components.css` — there is no typography plugin. `theme.css` is the import root and must keep the base/components/utilities ordering.

## Conventions

Commits are enforced by commitlint (`@commitlint/config-conventional`, 120-char header) with a custom type set: `breaking`, `feat`, `fix`, `refactor`, `docs`, `task`, `wip`, `chore`, `style`, `test`. `breaking` → major, `feat` → minor, `fix`/`refactor`/`docs`/`task` → patch; `wip`/`chore` release nothing. Releases are cut by semantic-release from `main` in GitLab CI — do not bump versions or edit `CHANGELOG.md` manually.

A pre-commit hook runs Prettier via lint-staged (single quotes, 120 cols, 2 spaces, `bracketSameLine`). Note `.husky/pre-commit` invokes it as `npm run fix` even though the project otherwise uses bun.

## Deployment

The site is static: `bun run build` emits HTML to `./dist`. Locally, `bun run dev` is served on a local domain.

Rebuilds are triggered by a webhook. **`server.js` and `bin/webhook.sh` are live deployment infrastructure — do not remove them.** Nothing inside this repo references either file; the caller is the deployment host, so grep will wrongly suggest they are dead code.

- `server.js` listens on port 3333 and runs `bin/webhook.sh` on `POST /webhook`.
- `bin/webhook.sh` runs `pull:docs` then `build`, i.e. re-clones every `DOC_VERSIONS` branch and regenerates the site.
- It shells out to `./bin/webhook.sh` by relative path, so `server.js` must be started from the repo root.
- `express` is a runtime `dependency` (not a devDependency) — it exists solely for `server.js`. It is not imported by any client code and plays no part in the VitePress build.
- `bin/webhook.sh` invokes `npm run`, so the deploy host needs npm on PATH even though local development uses bun.
- `POST /webhook` has no authentication, signature check, or source restriction: anything that can reach port 3333 triggers a git pull and a full rebuild.
