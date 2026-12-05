<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { useData, useRouter, withBase } from 'vitepress';
import MiniSearch, { type SearchResult } from 'minisearch';
import { highlight, knownVersions, searchVersion, tokenize, toHit } from '@/support/search';
import type { SearchHit, SearchRecord, ThemeConfig } from '@/types';
import SearchDialog from '@/components/Doc/SearchDialog.vue';

// Local search: the scraper writes one index file per version into the build
// (search/<version>.json). The current version's file is fetched the first time the box
// opens, and every version's when "All versions" is on; each is built into a MiniSearch
// index once and kept for the life of the page.

interface Engine {
  index: MiniSearch<SearchRecord>;
  records: Map<string, SearchRecord>;
}

const props = defineProps<{ open?: boolean }>();

const emit = defineEmits<{ close: [] }>();
const { page, theme } = useData<ThemeConfig>();
const router = useRouter();

const query = ref('');
const allVersions = ref(false);
const engines = shallowRef<Engine[]>([]);
const loading = ref(false);
const error = ref('');
const version = computed(() =>
  page.value.isNotFound
    ? theme.value.defaults.version
    : searchVersion(page.value.relativePath, theme.value.defaults.version, knownVersions(theme.value))
);

const cache = new Map<string, Promise<Engine>>();

const fetchJson = async <T,>(path: string): Promise<T> => {
  const response = await fetch(withBase(path));

  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}. Has the site been built?`);
  }

  return (await response.json()) as T;
};

const field = (record: SearchRecord, name: string): string => {
  switch (name) {
    case 'heading':
      return record.hierarchy[record.hierarchy.length - 1] ?? '';
    case 'tags':
      return record.tags.join(' ');
    default:
      return String(record[name as keyof SearchRecord] ?? '');
  }
};

const build = async (name: string): Promise<Engine> => {
  const records = await fetchJson<SearchRecord[]>(`/search/${name}.json`);
  const index = new MiniSearch<SearchRecord>({
    fields: ['heading', 'title', 'tags', 'content', 'code'],
    extractField: field,
    tokenize,
    searchOptions: {
      // A section's own heading outranks its page title, which outranks its text; code last.
      boost: { heading: 5, title: 3, tags: 2, content: 1, code: 0.5 },
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      combineWith: 'AND',
    },
  });

  index.addAll(records);

  return { index, records: new Map(records.map((record) => [record.id, record])) };
};

const engine = (name: string): Promise<Engine> => {
  if (!cache.has(name)) {
    // A failed fetch is not cached, so reopening the box retries it.
    cache.set(
      name,
      build(name).catch((cause) => (cache.delete(name), Promise.reject(cause)))
    );
  }

  return cache.get(name)!;
};

let scopeRequest = 0;

const loadScope = async () => {
  const request = ++scopeRequest;

  loading.value = true;
  error.value = '';

  try {
    const names = allVersions.value ? await fetchJson<string[]>('/search/versions.json') : [version.value];
    const loaded = await Promise.all(names.map(engine));

    if (request === scopeRequest) {
      engines.value = loaded;
    }
  } catch (cause) {
    if (request === scopeRequest) {
      engines.value = [];
      error.value = cause instanceof Error ? cause.message : String(cause);
    }
  } finally {
    if (request === scopeRequest) {
      loading.value = false;
    }
  }
};

// The dialog waits for the index. Shown while the index was still loading, it opened at full
// height on the loading notice and then shrank to fit (the first open after a deploy, before the
// browser has the new index). Once up, it stays up while "All versions" loads the others.
const shown = ref(false);

// Fetching and indexing a version takes a moment: start it when the reader heads for the box.
const warm = () => {
  engine(version.value).catch(() => {});
};

defineExpose({ warm });

watch(
  () => [props.open, version.value, allVersions.value] as const,
  ([open]) => {
    if (open) {
      loadScope();
    }
  },
  { immediate: true }
);

watch(
  () => [props.open, loading.value] as const,
  ([open, busy]) => {
    if (!open) {
      shown.value = false;
    } else if (!busy) {
      shown.value = true;
    }
  }
);

const hits = computed<SearchHit[]>(() => {
  const text = query.value.trim();

  if (text.length < 2) {
    return [];
  }

  return engines.value
    .flatMap((loaded) =>
      loaded.index.search(text).map((result: SearchResult) => ({ result, record: loaded.records.get(result.id)! }))
    )
    .sort((a, b) => b.result.score - a.result.score)
    .slice(0, 30)
    .map(({ result, record }) => toHit(record, highlight(record.content || record.code, result.terms)));
});

const onSelect = (hit: SearchHit) => {
  emit('close');
  router.go(hit.url);
};
</script>

<template>
  <SearchDialog
    v-model:query="query"
    v-model:all-versions="allVersions"
    :open="shown"
    :hits="hits"
    :version="version"
    :loading="loading"
    :error="error"
    @close="emit('close')"
    @select="onSelect">
    <template #brand>powered by MiniSearch</template>
  </SearchDialog>
</template>
