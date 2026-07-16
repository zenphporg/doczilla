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
bun run build:versions # scan src/ -> .vitepress/theme/data/versions.ts
bun run build:sidebar  # read each src/*/nav.json -> .vitepress/theme/data/sidebar.ts
bun run build:search   # crawl src/**/*.md -> .vitepress/theme/data/search.json (+ push to Meilisearch)
```

`prebuild` runs versions → sidebar → search. Bun honors npm's `pre*` lifecycle hook, so it fires automatically before `build`. `setup` is prebuild plus `pull:docs` first.

There is no linter beyond Prettier. Tests are Playwright e2e under `tests/e2e/` — deliberately kept out
of the source tree.

### bin/ is TypeScript, run through Node's native type stripping

`bin/**/*.ts` is executed directly by `node` — no build step, no ts-node. Two consequences:

- **Node 25 everywhere** — `engines` pins `>=25`, `.gitlab-ci.yml` uses `image: node:25`, and the deploy
  host runs 25.x. One version across local, CI and production, deliberately. Type stripping itself only
  needs ≥ 22.18, and `semantic-release@25` needs `^22.14.0 || >= 24.10.0`; 25 clears both. The deploy host
  runs `bin/webhook.sh` → `npm run build` → `prebuild`, so a downlevel Node there breaks production
  rebuilds with no local signal.
- **Type stripping does not rewrite import specifiers.** Local imports must name the real file —
  `from './logger.ts'`, not `'./logger.js'`. `tsconfig.json` sets `allowImportingTsExtensions` for this.
  This is why `bin/` and `config.ts` spell out `.ts`, e.g. `../../.vitepress/config.ts`.

**Extension rules differ by consumer, and both are load-bearing:**

| Where                                  | Style                                          | Why                                               |
| -------------------------------------- | ---------------------------------------------- | ------------------------------------------------- |
| `bin/**` and `.vitepress/config.ts`    | explicit `.ts`                                 | run by `node`, which does no extension resolution |
| inside `theme/` (composables, support) | extensionless (`./outline`, `@/support/utils`) | resolved by Vite/`moduleResolution: bundler`      |
| `.vue` imports                         | always `.vue`                                  | required everywhere                               |

`searchBuilder.ts` and `sidebarBuilder.ts` import their record types (`SearchRecord`, `SidebarEntry`) from
`.vitepress/theme/types.ts` via the `@/` alias, which node cannot resolve — safe only because `import type`
is erased before node sees it. The **generated** files use a relative `../types` instead: they are loaded by
node, Vite _and_ VitePress's own config loader, and the alias is not reachable from all three.

**The repo is 100% TypeScript.** `.vitepress/`, `bin/`, `tests/`, `vite.config.ts`, `playwright.config.ts`,
`server.ts` and `release.config.ts` — no `.js` remains anywhere outside `node_modules`/`dist`.
(`defaultColors.js` and `tailwind.config.js` were deleted in the Tailwind v4 migration.)

`release.config.ts` is loaded by a **third** mechanism, distinct from the two above: semantic-release finds
it via cosmiconfig 9, whose default search places include `release.config.ts` and which transpiles it with
the `typescript` package — no build step, and no type-stripping Node required. **Keep `typescript` a
devDependency**, or the release job loses its config _silently_ and falls back to semantic-release's
defaults rather than erroring.

## Content pipeline

`src/` is generated, not hand-edited. `pullVersions.ts` deletes and re-clones `src/<version>` for every entry in `DOC_VERSIONS`, so **any manual edit under `src/<version>/` is destroyed on the next `pull:docs`**. Edit the upstream docs repo instead. `src/public/` and `src/demo/` are committed and are not touched by the puller.

Three files under `.vitepress/theme/data/` are **build artifacts that are committed to git**. Never edit them by hand — regenerate:

| File          | Generated from                                  | By                  |
| ------------- | ----------------------------------------------- | ------------------- |
| `versions.ts` | directory names in `src/` matching `^\d+\.\d+$` | `versionBuilder.ts` |
| `sidebar.ts`  | `src/<dir>/nav.json` in each content dir        | `sidebarBuilder.ts` |
| `search.json` | `##` sections of every `src/**/*.md`            | `searchBuilder.ts`  |

`versions.ts` and `sidebar.ts` are emitted **annotated** (`Version[]`, `Record<string, SidebarEntry[]>`),
so `bun run typecheck` fails if a generator ever writes a shape the theme does not accept. That is the point
— do not strip the annotation to silence an error.

**The bootstrap knot.** `config.ts` imports `versions.ts` and `sidebar.ts` at module load, and
`sidebarBuilder.ts`/`runner.ts`/`meiliBuilder.ts` import `config.ts`. So the generators cannot run unless
their own output already exists — which is fine day to day, because the data files are committed. But if
they are ever deleted, `build:sidebar` fails with a module-not-found before it can regenerate them. Recover
by writing a stub (`export const sidebar: Record<string, SidebarEntry[]> = {};`) and re-running.
`versionBuilder.ts` is the exception: it imports no config, so `build:versions` always works.

`config.ts` derives `defaults.version` as the highest version string. Because the generators import it,
adding a top-level side effect to the config will run during generation too.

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

Entry is `.vitepress/theme/index.ts` → `layouts/LayoutController.vue`, which switches on `frontmatter.layout` (`home` / `maintenance` / default `doc`) to pick a layout under `components/{Home,Doc,Maintenance}/`.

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
- `ThemeConfig` in `.vitepress/theme/types.ts` describes what `config.ts` actually guarantees, not a
  defensive superset. `defaults.version`/`defaults.page` and `search.options` are required because config.ts
  always sets them (`defaultVersion` falls back to `'main'`). `githubUrl` and `editLink` are optional because
  the theme reads them but config.ts never sets them. Widening a field back to optional to silence an error
  pushes a `?.` into every consumer — fix the config or the component instead.
- Sidebar entries are a union (`SidebarEntry = SidebarGroup | SidebarItem`): `sidebarBuilder.ts` copies
  `nav.json` through as-is and only prefixes `link` on nested `items`, so a bare top-level link reaches the
  theme **unprefixed**. Narrow with `'items' in entry` rather than truthiness.
- `composables/sidebar.ts` and `prev-next.ts` import `isActive` from `./outline` directly, not via the
  `composable` barrel — the barrel would create an import cycle.

### Styling

**Tailwind v4, configured entirely in CSS, in one file.** There is no `tailwind.config.js` and no
`defaultColors.js` — both were deleted. `css/theme.css` is the theme's _only_ stylesheet (`base.css`,
`components.css` and `utilities.css` were inlined into it and removed). It reads top-down:

```
@import "tailwindcss";          ← must be first; CSS requires @import before any other rule
@plugin / @custom-variant / @source
@theme { … }                    ← the palette and layout primitives
@layer base { … }               ← resets, --dz-* vars, element defaults
@layer components { … }         ← .content prose styling
@layer utilities { … }          ← .table-of-contents, .kbd
```

Layer order is Tailwind's own (`theme, base, components, utilities`), which is _why_ `html.dark` inside
`@layer base` can override the palette `@theme` writes to `:root` — that is the mechanism behind the
stone→zinc `surface` flip. Reordering the blocks would break it.

PostCSS runs a single plugin, `@tailwindcss/postcss` (v4 bundles nesting, `postcss-import`, and prefixing —
all three were removed).

Colors are **v4's native oklch palettes**. The theme defines no custom colors: `primary`/`secondary`/
`accent`/`success`/`info`/`warning`/`danger`/`surface` are one-line aliases in `@theme` onto stock families
(yellow/violet/lime/emerald/cyan/amber/rose/stone). Opacity works via `color-mix()`, so `bg-primary-500/50`
needs no wrapper — the old `lch(var(--x) / <alpha-value>)` channel indirection is gone.

- **`surface` is stone in `:root` and zinc in `html.dark`.** That split is deliberate, not a duplicate.
- `--dz-*` in `@layer base` are the runtime-theming seam; they now hold real colors, not channels.
- Prose styling is hand-written `@apply` under `.content` in `@layer components` — no typography plugin.
- `ScrollTop.vue` is the only SFC with `<style scoped>` and it uses no `@apply`, so nothing needs `@reference`.

**v4 traps this migration hit — all of which fail _silently_ rather than erroring:**

| v3                    | v4                                         | Why it matters                                                                                           |
| --------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `bg-[--x]`            | `bg-(--x)`                                 | v3 shorthand compiles to the literal `color: --x`. Invalid CSS, no warning.                              |
| `ring-opacity-5`      | `ring-black/5`                             | Emits nothing; the ring silently paints at full opacity.                                                 |
| `@media screen(md)`   | `@media (width >= theme(--breakpoint-md))` | Passes through as an invalid query that never matches.                                                   |
| `shadow-sm`           | `shadow-xs`                                | v4 rescaled: v4's `shadow-sm` is v3's larger `shadow`.                                                   |
| `outline-none`        | `outline-hidden`                           | v4's `outline-none` is `outline-style:none`; v3's transparent-outline behaviour is now `outline-hidden`. |
| `@apply x !important` | `@apply x!`                                | Errors at build.                                                                                         |
| `blur-0`              | `blur-none`                                | Errors at build.                                                                                         |

`rounded`, bare `shadow`, `flex-shrink-0`, `bg-gradient-to-*` and `from-<n>%` all still work — v4 kept them
as aliases. Verify a suspect utility by grepping the built CSS in `dist/assets/style.*.css`; note that
utilities used only with variants (`focus:outline-none`) or via `@apply` never appear as a bare `.class{}`,
and some are emitted in combined selectors (`.flex-shrink-0,.shrink-0{…}`), so a naive grep will report
false negatives.

**Colours live in `.vue` files too, not just `css/`.** `Home.vue` and `Logo.vue` reference `--color-*` from
inside Tailwind arbitrary values (`drop-shadow-[0_20px_20px_color-mix(in_oklab,var(--color-black)_80%,transparent)]`)
and inline SVG `stop-color` styles that feed the homepage hero's four gradient `<defs>`. A colour-layer
change that only sweeps `css/` will silently black out that SVG while every gate stays green. Grep
`.vue`, `.css` **and** `src/**/*.md` (it is a `@source`), and open the pages afterwards. Inside arbitrary
values spaces must be underscores (`in_oklab`); inside `style="…"` they must be real spaces.

## Conventions

Commits are enforced by commitlint (`@commitlint/config-conventional`, 120-char header) with a custom type set: `breaking`, `feat`, `fix`, `refactor`, `docs`, `task`, `wip`, `chore`, `style`, `test`. `breaking` → major, `feat` → minor, `fix`/`refactor`/`docs`/`task` → patch; `wip`/`chore` release nothing. Releases are cut by semantic-release from `main` in GitLab CI — do not bump versions or edit `CHANGELOG.md` manually.

A pre-commit hook runs Prettier via lint-staged (single quotes, 120 cols, 2 spaces, `bracketSameLine`). Note `.husky/pre-commit` invokes it as `npm run fix` even though the project otherwise uses bun.

## Deployment

The site is static: `bun run build` emits HTML to `./dist`. Locally, `bun run dev` is served on a local domain.

Rebuilds are triggered by a webhook. **`server.ts` and `bin/webhook.sh` are live deployment infrastructure — do not remove them.** Nothing inside this repo references either file; the caller is the deployment host, so grep will wrongly suggest they are dead code.

- `server.ts` listens on port 3333 and runs `bin/webhook.sh` on `POST /webhook`.
- **The host starts it with `node server.ts`** (renamed from `server.js` on 2026-07-16). That command lives on the deploy host, not in this repo, so renaming this file again silently breaks the listener with no local signal. It runs under type stripping, so the host needs Node 25 — see `engines`.
- `bin/webhook.sh` runs `pull:docs` then `build`, i.e. re-clones every `DOC_VERSIONS` branch and regenerates the site.
- It shells out to `./bin/webhook.sh` by relative path, so `server.ts` must be started from the repo root.
- `express` is a runtime `dependency` (not a devDependency) — it exists solely for `server.ts`. It is not imported by any client code and plays no part in the VitePress build.
- `bin/webhook.sh` invokes `npm run`, so the deploy host needs npm on PATH even though local development uses bun.
- `POST /webhook` has no authentication, signature check, or source restriction: anything that can reach port 3333 triggers a git pull and a full rebuild.
