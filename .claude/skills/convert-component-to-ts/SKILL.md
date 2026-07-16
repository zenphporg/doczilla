---
name: convert-component-to-ts
description: Convert a Vue SFC in .vitepress/theme to TypeScript — add lang="ts", type props/emits/refs against theme/types.ts, and verify with typecheck + tests + build. Use when converting theme components during the Stage 2.4 TypeScript migration, or when adding a new component that must be typed.
---

# Convert a component to TypeScript

Stage 2.4 of `.claude/plans/roadmap.md`. There are 38 components; 10 declare props, 2 declare emits. The rest need only `lang="ts"` and correctly typed locals.

Convert **one component per commit-sized chunk** and run the gates each time. A batch that fails typecheck gives you no signal about which file broke it.

## The rules that matter here

**Never import compiler macros.** `defineProps`, `defineEmits`, `defineExpose`, `withDefaults` are compiler macros — importing them from `vue` makes the compiler complain. Everything else must be imported explicitly; this project removed `unplugin-auto-import`, so there is no injection.

**Import order:** `vue` → `vitepress` → `@vueuse/core` → `@headlessui/vue` → `composable` → `@/…`. Types come from `@/types`.

**`useData` takes the theme generic.** Always `useData<ThemeConfig>()`, never bare `useData()` — bare gives you `any` for `theme.value` and silently defeats the whole exercise.

## Steps

1. `<script setup>` → `<script setup lang="ts">`.

2. Convert runtime prop declarations to type-based. This is the actual win — `item: Object` tells you nothing:

   ```ts
   // before
   const props = defineProps({ item: Object, entry: String });

   // after
   import type { SidebarItem } from '@/types';
   const props = defineProps<{ item: SidebarItem; entry?: string }>();
   ```

   Use `withDefaults(defineProps<Props>(), { … })` when a default is needed. Check the template for how each prop is actually used before deciding optionality — the runtime declarations are not reliable about it.

3. Type emits. Both current uses are `defineEmits(['close'])`:

   ```ts
   const emit = defineEmits<{ close: [] }>();
   ```

4. Type refs that start empty. `ref()` infers `undefined`; say what it will hold:

   ```ts
   const client = ref<Meilisearch | null>(null);
   const currentVersion = ref<string | undefined>();
   ```

5. Type event handlers. `(event) => …` is an implicit `any` under `strict`:

   ```ts
   const onClick = (event: MouseEvent) => { … };
   ```

6. Add any new shared shape to `.vitepress/theme/types.ts` rather than declaring it inline twice.

## Gates — all three, every time

```bash
bun run typecheck   # vue-tsc --noEmit, strict
bun run test        # playwright smoke suite
bun run build       # SSR-renders every page: catches what the 4 tests don't
```

`build` is not optional. The smoke suite walks four flows; the build renders every page and therefore mounts every component. It is the only thing that exercises components like `NotFound`, `ScrollTop`, or the Home cards.

**One blind spot:** `LocalSearchBox.vue` is never compiled under `SEARCH_TYPE=meilisearch`, because `__VP_LOCAL_SEARCH__` is a compile-time flag. If you touch either search box, also run:

```bash
SEARCH_TYPE=local bun run build
```

## Traps seen in this codebase

- `theme.value.githubUrl` and `theme.value.editLink` are read by components but never set in `config.js`. They are typed optional in `types.ts` to match reality. Do not "fix" the type to required — fix the config or leave it.
- Vue strips warnings from production builds. A template referencing an undefined property fails loudly in `dev` and silently in `build`. That is why the smoke suite runs against the dev server.
- Importing a composable from the `composable` barrel _inside another composable_ creates a cycle (the barrel re-imports it). Inside `composables/`, import from the sibling module directly.
