# Doczilla Roadmap

Rebuild Doczilla into a modern, pristine documentation tool — one good enough to use on real projects — and then, from that foundation, build the automation that turns it into a platform worth selling.

Written 2026-07-16. Measurements are from the repo as it stands today, not estimates.

---

## Status

Update this section as work lands — it is the first thing to read when picking the work back up.

- [x] **Stage 1 — Testing tools.** Playwright + 4-test smoke suite in `tests/e2e/`. `bun run test`. Vitest not added yet (no unit tests worth writing until the scraper is rewritten).
- [x] **2.1 partial — automation fixes.** `DOC_VERSIONS` lazy parse; `await indexSearchData()`; Meilisearch error causes surfaced. Still open: the bootstrap knot, non-fatal failures, destructive `pull:docs`, ambient TLS.
- [x] **Dependency upgrade.** All majors bumped. meilisearch 0.38 → 0.59 renamed `MeiliSearch` → `Meilisearch` (breaking). TypeScript pinned to **5.x** — `vue-tsc` crashes on TypeScript 7.
- [x] **Auto-import removed.** Both unplugins gone; 121 explicit import bindings across 33 files. Component question settled: **keep the existing components**, convert in place. No shadcn, no reka-ui swap.
- [x] **2.4 TypeScript — done.** `bun run typecheck` clean under `strict` across `.vitepress/`, `bin/` and `tests/`; 8 e2e tests pass; builds clean under both `SEARCH_TYPE` values.
  - [x] `tsconfig.json` (replaces `jsconfig.json`), `strict: true`, `bun run typecheck` → `vue-tsc --noEmit`, verified to actually fail on a planted error.
  - [x] `theme/types.ts` — `ThemeConfig` etc. Consumed via `useData<ThemeConfig>()`.
  - [x] **All composables converted.** `composables/` is 100% TypeScript.
  - [x] `outline.ts` — added `tests/e2e/outline.spec.js` alongside it; the smoke suite never scrolls, so the composable had zero coverage. Mutation-tested.
  - [x] **All 38 components converted.** 34 got `lang="ts"`; 4 are template-only. `.vitepress/env.d.ts` declares `__VP_LOCAL_SEARCH__` and `navigator.userAgentData`.
  - [x] **Bare `useData()` swept** — 15 files typed; `LayoutController` left bare (destructures only `frontmatter`). Surfaced 10 hidden errors, incl. the `!= false` link guards below.
  - [x] **`bin/` → TypeScript** — 10 files, run via Node native type stripping. Deploy host confirmed 25.x. Imports must name `.ts` (stripping doesn't rewrite specifiers) → `allowImportingTsExtensions`. Generators verified byte-identical output (131 sections) before/after. (`defaultColors.js` was left as `.js` here, then deleted outright in 2.2.)
  - [x] `tests/e2e/sidebar.spec.js` added and mutation-tested — `Sidebar.vue`'s union narrowing was the riskiest rewrite and had no coverage.
  - [x] **The last `.js` in `.vitepress/` converted** — `config.ts`, `theme/index.ts` (now `satisfies Theme`),
        `theme/support/{sidebar,utils}.ts`. `.vitepress/` is 100% TypeScript. Typechecking `config` for the
        first time surfaced 4 errors that `checkJs: false` had been hiding; added `@types/markdown-it-container`.
  - [x] **Generators now emit `.ts`** — `versions.ts` (`Version[]`) and `sidebar.ts`
        (`Record<string, SidebarEntry[]>`) are annotated, so `typecheck` fails if a generator writes a shape
        the theme rejects. Verified by planting a bad key and watching it fail. Generated files import types
        relatively (`../types`), not via `@/` — they are loaded by node, Vite _and_ VitePress's config loader,
        and the alias resolves in only some of those.
  - [x] **Root configs + tests converted** — `vite.config.ts`, `playwright.config.ts`, `server.ts`, and all
        four files under `tests/e2e/`. The specs were never typechecked before (tsconfig globbed
        `tests/**/*.ts` while they were `.js`); converting them surfaced 5 errors, one real
        (`offsetTop` on `Element`). Added `@types/express`. `server.ts` verified to actually boot and listen
        on 3333 — **the deploy host's start command must become `node server.ts`.**
  - [x] **Fixed lint-staged** — its glob was `*.{js,json,md}`, so after the migration the pre-commit
        Prettier hook would never fire on a `.ts`/`.vue`/`.css`-only change. Now `*.{js,ts,vue,css,json,md}`.
  - [x] **`release.config.ts`** — the repo is now 100% TypeScript. I had claimed this file _must_ stay `.js`
        and wrote that into the docs; it was wrong, asserted from memory without checking. cosmiconfig 9.0.2
        lists `release.config.ts` in its default search places and ships a `.ts` loader that transpiles via
        the `typescript` package. Verified by loading it through cosmiconfig exactly as
        `semantic-release/lib/get-config.js` does, and exercising `transform` — identical output
        (`feat`→Features, short hash, issue links, refs filtered, unknown type→undefined/dropped).
        Typed with semantic-release's own `Options` (it ships `index.d.ts`) via `satisfies`.
  - [x] **Node 25 standardised across local, CI and the deploy host** — `engines: >=25`, `.gitlab-ci.yml`
        `image: node:25`. This fixed a **pre-existing** bug, not one from this work: `semantic-release@25`
        declares `^22.14.0 || >= 24.10.0`, which `node:21.7.1` never satisfied — the release job had been
        running on an unsupported Node, surviving only because npm treats `EBADENGINE` as a warning.
        Verified no installed package excludes node 25.
- [x] **2.2 Tailwind v4 — done.** 3.4.19 → 4.3.3. Config is now pure CSS: `tailwind.config.js` and
      `bin/defaultColors.js` deleted, PostCSS reduced to `@tailwindcss/postcss` (autoprefixer, postcss-import
      and `tailwindcss/nesting` removed — v4 bundles all three), `@iconify/tailwind` → `@iconify/tailwind4`.
      base.css 523 → 160 lines. Verified: build clean, typecheck clean, 8 e2e pass, no console errors, and
      both modes render correctly (surface = stone in light / zinc in dark, confirmed at runtime).
      Then consolidated: `base/components/utilities.css` inlined into `css/theme.css` as `@layer` blocks and
      deleted — one stylesheet, 913 lines. Emitted CSS byte-identical (116,487 b) before and after, so it is
      a pure refactor. Layer order (`theme, base, components, utilities`) is load-bearing: it is what lets
      `html.dark` in `@layer base` beat the `@theme` palette on `:root`.
- [ ] **2.5 Real scraper.**
- [ ] **2.6 VitePress canary job.**

### 2.2 Tailwind v4 — survey and plan

**The headline: there are no custom colors.** Every colour in the theme is either a stock Tailwind palette
re-implemented by hand in LCH, or a semantic alias onto one. Decision (2026-07-16): drop the LCH layer and
use v4's native oklch palettes.

- `bin/defaultColors.js` (293 lines) = Tailwind's stock palette in LCH → **delete**.
- `base.css` `:root` carries 22 stock LCH palettes (~290 lines) → **delete**, v4 ships these as oklch.
- The 8 "custom" families are pure aliases → keep as one-line aliases onto v4 natives:
  `primary`→yellow, `secondary`→violet, `accent`→lime, `success`→emerald,
  `info`→cyan, `warning`→amber, `danger`→rose, `surface`→**stone in `:root`, zinc in `html.dark`**.
  That light/dark surface split is deliberate — it is _not_ a duplicate definition. Do not "dedupe" it.
- `--color-white: lch(100% 0.03 277.8)` converts to `oklch(1 0.0001 278.1)` — chroma 0.0001 is
  imperceptible. It is plain `white`. The one candidate for a custom oklch value isn't one.

Net: ~800 lines of colour plumbing collapse to ~90 lines of aliases.

**Namespace collision (the trap).** v4 owns the `--color-*` namespace and expects a _real color_ there;
today `--color-red-500` holds bare LCH channels (`55.79% 77.27 31.86`). Ported as-is, `bg-red-500` emits
`background-color: 55.79% 77.27 31.86` — invalid, and it fails **silently**. Deleting the channel layer
removes the collision entirely.

**The rest of the surface, measured:**

| Item                                              | Count            | Action                                                                                                                             |
| ------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `<alpha-value>` entries in `tailwind.config.js`   | 88               | Delete — v4 applies opacity via `color-mix()`, so `bg-primary-500/50` works on any color with no wrapper.                          |
| `lch(var(--…))` wrappers in `base.css` (`--dz-*`) | 38               | Unwrap to `var(--color-…)`; the var is a real color now.                                                                           |
| `--dz-*` component vars                           | 45 def / 19 used | Keep as-is; they are the runtime-theming seam.                                                                                     |
| `@apply` in `css/`                                | 123              | Supported in v4. Only 1 SFC has `<style scoped>` (`ScrollTop.vue`) and it has no `@apply`, so **no `@reference` plumbing needed**. |
| `theme("colors.x")` calls                         | 16               | → `var(--color-x)`.                                                                                                                |
| `screen(xl)` calls                                | 3                | Removed in v4 → `@media (width >= theme(--breakpoint-xl))`.                                                                        |
| `icon-[…]` usages                                 | 18               | `@iconify/tailwind` → `@iconify/tailwind4` (1.2.3 is published).                                                                   |

Also: `darkMode: 'selector'` → `@custom-variant dark`; `theme.css`'s three `@import "tailwindcss/*"` →
`@import "tailwindcss"`; PostCSS `tailwindcss` + `tailwindcss/nesting` + `autoprefixer` → `@tailwindcss/postcss`
(v4 bundles nesting and prefixing); `content` globs → auto-detection or `@source`.

**What actually broke, and how it was caught.** Every one of these built green — none error:

| v3                             | v4                                  | Symptom if missed                                                               |
| ------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------- |
| `bg-[--x]` (15 sites)          | `bg-(--x)`                          | compiled to literal `color: --dz-link-color`; every link/table/code colour dead |
| `ring-opacity-5` (3)           | `ring-black/5`                      | emitted nothing → ring painted solid black                                      |
| `@media screen(md/sm)` (2)     | `(width >= theme(--breakpoint-md))` | invalid query, never matched                                                    |
| `shadow-sm` (3)                | `shadow-xs`                         | v4 rescaled; shadows grew                                                       |
| `outline-none` (8)             | `outline-hidden`                    | lost the transparent-outline forced-colors behaviour                            |
| `@apply x !important` (3)      | `@apply x!`                         | build error                                                                     |
| `blur-0` (1)                   | `blur-none`                         | build error                                                                     |
| `lch(var(--x))` in `.vue` (15) | `var(--x)` / `color-mix(…)`         | **destroyed the homepage hero** — see below                                     |

Only the last two failed the build. The rest were found by grepping `dist/assets/style.*.css` for what was
actually emitted. **A green build proves almost nothing here.**

**The miss worth remembering.** The colour sweep grepped `lch(` in `.vitepress/theme/css/` only, and the
roadmap dutifully recorded "38 wrappers in base.css" as if that were the whole surface. It wasn't: 15 more
lived in `.vue` files — `Home.vue` and `Logo.vue` — inside Tailwind arbitrary values
(`drop-shadow-[0_20px_20px_lch(var(--color-black)/.80)]`) and inline SVG `stop-color` styles. Once
`--color-*` held real colours, every one became `lch(oklch(…))`, which killed all four SVG gradient `<defs>`
on the homepage: the hero card rendered as solid black. Build, typecheck, 8 e2e tests and console were all
green throughout; the user found it by looking at the page. **Grep the whole theme — `.vue`, `.css` and
`src/**/*.md` (it's a `@source`) — not one directory, and open the pages afterwards.**

A full sweep of all 29 routes × light/dark now passes: no console errors, no gradient stop resolving to
black, no missing `<defs>`, all three layouts (home/doc/maintenance) plus 404 correct. The dev server emits
a MIME error on unknown routes from its SPA fallback; it does not reproduce under `bun run preview`.

Not broken, despite the upgrade guide implying otherwise: `rounded`, bare `shadow`, `flex-shrink-0`,
`bg-gradient-to-*`, `from-<n>%` — v4 keeps them as aliases. Confirm against the built CSS, not the guide;
and beware that variant-only utilities (`focus:outline-none`) and combined selectors
(`.flex-shrink-0,.shrink-0{…}`) make naive greps report false negatives.

**Left as a deliberate behaviour change — needs a human eye.** `--dz-body-background` in `html.dark` was
`lch(var(--color-surface-900), 0.5)`. That is invalid CSS (a comma before the alpha; `lch()` wants `/ 0.5`),
so in v3 the dark body background was silently broken. It is now
`color-mix(in oklab, var(--color-surface-900) 50%, transparent)` — i.e. the alpha the author clearly
intended, applied for the first time. Dark mode therefore does not look identical to v3 here. That is a fix,
but it is a visible one.

### Found during 2.4 — not yet fixed

Deliberately left alone to avoid behaviour changes mid-conversion. Each is a real defect.

- **`sidebarBuilder.ts` never prefixes a bare top-level link.** It only rewrites `link` on nested `items`,
  so a `nav.json` entry without `items` reaches the theme with its raw, unprefixed link — a broken href.
  The theme handles the shape; the generator doesn't. Fix alongside 2.5.
- **The bootstrap knot is now load-bearing, and sharper.** `config.ts` imports `versions.ts`/`sidebar.ts` at
  module load; `sidebarBuilder`/`runner`/`meiliBuilder` import `config.ts`. Deleting the generated data files
  makes `build:sidebar` fail with module-not-found _before_ it can regenerate them — recover with a stub, or
  run `build:versions` first (it imports no config). Breaking this cycle properly belongs with 2.5: the
  generators should read `srcDir`/`cleanUrls` from a small standalone module rather than the whole config.
- **A missing `SEARCH_HOST` skips index generation entirely.** With `provider: meilisearch` and no
  `SEARCH_HOST`/`ADMIN_KEY`, `runner.ts` never calls `generateIndex`, so `search.json` is not written at
  all — worse than the documented "written to disk but not pushed". Part of the non-fatal-failures item.
- **`searchBuilder.ts` ids are positional** (`id: results.length + 1`), so inserting a section renumbers
  everything after it. Content-addressed ids are a 2.5 deliverable.

## The order

1. **Testing tools** — so the rebuild has a safety net.
2. **The complete upgrade** — TypeScript, Tailwind v4, current VitePress, components, corrected automation, a real scraper. Ships as a pristine tool you use on your own projects.
3. **Auto-generation** — point it at a repo, get docs.
4. **Drift management** — notice when the code moves and the docs don't.
5. **Productize** — once it's an amazing docs platform, figure out the service, the site, the go-to-market.

Stages 3–5 are deliberately not designed yet. They get brainstormed when Stage 2 is done and you've lived with the tool.

---

## What you're starting from

|                       |                                                                                                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Theme                 | 38 Vue components, 2,136 lines                                                                                                                 |
| CSS                   | 1,152 lines, hand-written                                                                                                                      |
| Build scripts         | 22 JS files, 1,288 lines                                                                                                                       |
| Coupling to VitePress | **5 public APIs** — `useData`, `withBase`, `useRouter`, `onContentUpdated`, `defineConfigWithTheme`, plus the `__VP_LOCAL_SEARCH__` build flag |
| Tests                 | **none**                                                                                                                                       |
| VitePress             | 1.6.4 — the current stable. v2 exists only as `2.0.0-alpha.18`                                                                                 |
| Tailwind              | 3.4.19; v4.3.2 is out                                                                                                                          |
| Vue                   | 3.5.40 — already current                                                                                                                       |

The important number is the coupling: five public APIs. Because the theme was written from scratch instead of extending VitePress's default theme, it barely touches VitePress. That's why this upgrade is affordable rather than terrifying. The decision that looked expensive is what makes the rebuild cheap.

The theme is in good shape. The weak part is `bin/scripts/` — the content pipeline.

---

## Stage 1 — Testing tools

**Vitest.** It's the Vite-native test runner, so it reads your existing `vite.config.js` — aliases (`@`, `composable`) and the auto-import plugins work without a second config to maintain. Nothing else fits this stack as cleanly.

Three kinds of test, in order of value:

**1.1 Build-script tests (highest value).** `sidebarBuilder`, `versionBuilder`, `searchBuilder` are pure functions over a directory of files. Point them at a fixture docs tree and assert the output. These are trivial to write and they are exactly what breaks during a rebuild. Today they have zero coverage and they're the code most likely to bite you.

**1.2 Component tests.** `@vue/test-utils` + Vitest, on the components with real logic rather than markup: `useVersion` (localStorage + path parsing), `usePrevNext`, the sidebar's active-state resolution, the search box's grouping logic.

**1.3 One end-to-end smoke test.** Playwright. A single spec: the site builds, the home page loads, Get Started navigates, `Cmd+K` opens search, a query returns a hit, clicking it lands on the right anchor. That one test would have caught everything we manually verified in the browser today, and it's the test that protects you during the TypeScript and Tailwind migrations.

**Also worth adding here:** a CI job. GitLab CI currently only runs semantic-release — nothing verifies a build.

### Script layout

`test` is the aggregate and grows as tools land. Today it's e2e only:

```jsonc
"test":        "playwright test",       // grows to: vitest run && playwright test
"test:e2e":    "playwright test",
"test:e2e:ui": "playwright test --ui",
```

The target shape, once the rest exists:

```jsonc
"lint":      "eslint .",
"typecheck": "vue-tsc --noEmit",
"test:unit": "vitest run",
"test:e2e":  "playwright test",
"test":      "vitest run && playwright test",
"check":     "eslint . && vue-tsc --noEmit && vitest run && playwright test",
```

`check` is what CI runs — ordered cheapest-first so it fails fast. Scripts call binaries directly rather than `bun run x && bun run y`, so nothing depends on which package manager is present (the deploy host runs npm).

Two blockers, neither solvable today:

- **`typecheck` is unblocked.** ~~`dts: false`~~ — auto-import was removed entirely, so there is no build-time injection for TypeScript to model. `typescript` 5.9.3 and `vue-tsc` 5.9.3 are installed; the script can be added as soon as `tsconfig.json` exists.
- **`lint` has no linter.** `eslint` is not a dependency and there is no config file — yet `eslint-plugin-jsdoc` is a devDependency (currently `^63.0.13`, carried through a 48→63 major bump for a linter that has never run). Either install and configure eslint or drop the orphaned plugin.

---

## Stage 2 — The complete upgrade

The deliverable is a pristine Doczilla you use on real projects. Recommended internal order, and the reasoning matters more than the sequence:

### 2.1 Fix the automation first

These are known defects, found while working in the code today. Fix them before layering a rewrite on top:

- **The bootstrap knot.** `.vitepress/config.js` imports `theme/data/versions.js` and `sidebar.js` at module load, while the generators that _produce_ those files import `config.js`. That circularity is why the generated files must be committed to git — a fresh clone can't generate them without already having them. Untangle it and those three files stop being tracked artifacts.
- **Swallowed failures.** `generateIndex` and `indexSearchData` catch, print red, and exit 0. A failed index push ships a site with broken search and a green build.
- **Destructive pull.** `pull:docs` runs `rm -rf` on each version directory and re-clones. Fetch and reset instead, so an interrupted pull can't leave you with nothing.
- **Ambient TLS.** The Meilisearch push works only if the machine happens to trust ServBay's private CA. Make the CA an explicit config value.
- **Positional search ids.** Covered in 2.5 — it's the biggest one.

### 2.2 Tailwind v4

Do this before touching components, because it redefines what a design token is, and every component decision depends on that.

v4 is CSS-first and natively understands modern color spaces. `bin/defaultColors.js` — 293 lines of hand-maintained LCH triplets — and the `lch(var(--color-x) / <alpha-value>)` plumbing in `tailwind.config.js` largely collapse into a `@theme` block. This migration **deletes** code rather than adding it.

Expect the real work to be in `components.css` (1,152 lines of hand-written `@apply` rules under `.content`), not in the config.

### 2.3 Decide the component question — before converting anything

**This decision has to come before the TypeScript work, or you'll convert components you then delete.**

Three honest options:

**(a) Keep your components, convert to TypeScript.** Lowest risk. You keep the design system you built. But `@headlessui/vue` is effectively in maintenance for Vue, so the behaviour layer under your dropdowns, dialogs, and search combobox is a slowly aging dependency.

**(b) Keep your components, swap Headless UI for reka-ui.** reka-ui (2.10.1) is actively developed and is what shadcn-vue is built on. This replaces only the invisible behaviour layer — your markup and design survive. This is the option I'd pick.

**(c) Adopt shadcn-vue.** Worth understanding what it actually is: not a library you install, but a generator that copies components into your repo — and they arrive carrying their own token vocabulary (`--background`, `--foreground`, `--muted`). You have a deliberate `primary`/`secondary`/`accent` system in LCH. Adopt it wholesale and _its_ design system quietly becomes yours, and the hand-built thing is what gets eaten. If you want shadcn's patterns, copy them by hand onto your tokens.

There's a real argument for (c) that I don't want to hide: if Doczilla eventually generates docs for _other people's_ projects, a conventional token system is easier for strangers to theme than a bespoke one. That's a product argument, not a code argument — but it's yours to weigh.

### 2.4 TypeScript

Mechanical, but it touches every file, so do it once the component question is settled.

**Done: auto-import removed.** `unplugin-auto-import`, `unplugin-vue-components`, and the orphaned `unplugin-icons` are gone. 121 import bindings were added explicitly across 33 files, so TypeScript now sees a plain codebase with no build-time injection to model, and the composables-listed-in-two-places hazard is gone for good. Verified by the smoke suite plus a full SSR build under both `SEARCH_TYPE` values.

Remaining for this step: replace `jsconfig.json` with `tsconfig.json`, then convert components to `lang="ts"` incrementally.

Convert `bin/scripts/` too, not just the theme. That's where the logic that matters lives, and it's the code Stages 3–5 build on.

Replace `jsconfig.json` with `tsconfig.json`; the path aliases carry over unchanged.

### 2.5 A real scraper

The current `searchBuilder.js` is the weakest code in the repo and the piece everything later depends on:

- It attacks raw markdown with regular expressions to strip code fences, `:::` containers, and Vue tags. Fragile by construction.
- It only splits on `##`. Deeper structure is invisible to search.
- It reads frontmatter `tags` and then never indexes them, even though every demo page has them.
- **Ids are positional** — `id: results.length + 1`. Insert one section near the top and every id downstream shifts. That's why every build wipes the entire Meilisearch index and re-pushes it wholesale instead of updating what changed.

Rewrite it to walk the markdown-it token stream — the structured tree the parser already produces — instead of the text. You get real section trees, stable content-addressed ids, tags indexed, and, because ids stop churning, the ability to push only what changed.

Those stable ids are also what Stage 4 will need in order to point at "this specific doc section." This is the piece of Stage 2 that most directly becomes the product.

### 2.6 VitePress: currency as a process

You're already on the latest stable (1.6.4). v2 is `2.0.0-alpha.18` — do not chase an alpha into a tool you rely on.

"Keep up with releases" is a CI job: install `vitepress@next`, build, report. With a five-API surface it will stay green almost always, and when it breaks you get a red check instead of a surprise six months later. When v2 goes stable, you'll already know whether you're ready.

### Definition of done for Stage 2

You point Doczilla at one of your own projects, run it, and it's better than what you have today: typed, current, tested, with a search index that updates incrementally and a build that fails loudly when something's wrong.

---

## Stage 3 — Auto-generation

Not designed yet. Brainstorm once Stage 2 ships and you've used it.

The shape: point it at a git repo, ingest the source, produce a first-draft doc set. The open question to settle first is **what unit a doc describes** — a file, a function, a module, an endpoint. That decision constrains everything in Stage 4 and is expensive to change later.

## Stage 4 — Drift management

Not designed yet. Depends on Stage 3's answer.

The shape: fingerprint the source regions a doc claims to describe. When the fingerprint changes and the doc doesn't, that's a candidate. Cheap hashing does the detection with no AI at all; the AI's only job is judging whether a given change actually invalidates what the doc says. That judgement is the hard part and the whole value.

## Stage 5 — Productize

Once it's an amazing docs platform: the service, multi-tenancy, the marketing site, pricing, go-to-market.

---

## Risk being accepted, on purpose

Building the tool first means the drift-detection idea — the genuinely differentiated part — stays untested until Stage 4. That's a deliberate trade: the upgraded tool has standalone value to you regardless of whether the platform ever ships, and using it daily on real projects is its own form of validation. Worth naming so it's a choice rather than a surprise.
