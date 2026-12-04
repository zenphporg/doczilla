<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { Dialog, DialogPanel, TransitionChild, TransitionRoot } from '@headlessui/vue';
import type { SearchHit } from '@/types';

// The dialog both search boxes share. A box owns where hits come from (LocalSearchBox: the
// scraped index files; MeilisearchBox: the server); everything the reader sees is here.
//
// The result list is a plain ARIA combobox/listbox driven from here, not Headless UI's Combobox:
// that one loses its active option when the results re-render, and selects the highlighted
// result whenever the input blurs, which made the "All versions" checkbox navigate away.
const props = defineProps<{
  open?: boolean;
  hits: SearchHit[];
  /** The version searches are scoped to unless allVersions is on. */
  version: string;
  loading?: boolean;
  error?: string;
}>();

const emit = defineEmits<{ close: []; select: [hit: SearchHit] }>();

const query = defineModel<string>('query', { required: true });
const allVersions = defineModel<boolean>('allVersions', { required: true });

const minLength = 2;
const trimmed = computed(() => query.value.trim());
const showEmpty = computed(
  () => trimmed.value.length >= minLength && !props.loading && !props.error && props.hits.length === 0
);

const onEscapeKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    emit('close');
  }
};

onMounted(() => window.addEventListener('keydown', onEscapeKeyDown));
onUnmounted(() => window.removeEventListener('keydown', onEscapeKeyDown));

// The top hit is active whenever the results change, so Enter right after typing opens it.
const active = ref(0);
const list = ref<HTMLElement | null>(null);

watch(
  () => props.hits,
  () => {
    active.value = 0;
  }
);

const optionId = (index: number) => `search-hit-${index}`;

const move = async (step: number) => {
  if (props.hits.length === 0) {
    return;
  }

  active.value = Math.min(props.hits.length - 1, Math.max(0, active.value + step));
  await nextTick();
  list.value?.querySelector(`#${optionId(active.value)}`)?.scrollIntoView({ block: 'nearest' });
};

const select = (hit: SearchHit | undefined) => {
  if (hit) {
    emit('select', hit);
  }
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.isComposing) {
    return;
  }

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      move(1);
      break;
    case 'ArrowUp':
      event.preventDefault();
      move(-1);
      break;
    case 'Enter':
      event.preventDefault();
      select(props.hits[active.value]);
      break;
  }
};
</script>

<template>
  <TransitionRoot :show="open" as="template" @after-leave="query = ''" appear>
    <Dialog as="div" class="relative z-30" @close="emit('close')">
      <TransitionChild
        as="template"
        enter="ease-out duration-300"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="ease-in duration-200"
        leave-from="opacity-100"
        leave-to="opacity-0">
        <div class="fixed inset-0 z-30 transition-opacity bg-surface-400/50 dark:bg-surface-600/50 backdrop-blur" />
      </TransitionChild>

      <div class="fixed inset-0 z-40 w-screen p-4 overflow-y-auto sm:p-6 md:p-20">
        <TransitionChild
          as="template"
          enter="ease-out duration-300"
          enter-from="opacity-0 scale-95"
          enter-to="opacity-100 scale-100"
          leave="ease-in duration-200"
          leave-from="opacity-100 scale-100"
          leave-to="opacity-0 scale-95">
          <DialogPanel
            class="max-w-xl mx-auto overflow-hidden transition-all transform bg-white divide-y rounded-md shadow-2xl divide-surface-100 dark:bg-surface-950 dark:divide-surface-600 ring-1 ring-black/5">
            <div>
              <div class="relative">
                <i
                  class="icon-[heroicons--magnifying-glass] pointer-events-none absolute left-4 top-3 h-6 w-6 text-surface-600 dark:text-surface-400"
                  aria-hidden="true" />
                <input
                  :value="query"
                  type="text"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-controls="search-results"
                  :aria-expanded="hits.length > 0"
                  :aria-activedescendant="hits.length > 0 ? optionId(active) : undefined"
                  class="w-full h-12 pr-4 bg-transparent border-0 pl-[3.25rem] text-surface-900 dark:text-surface-400 placeholder:text-surface-600 dark:placeholder:text-surface-400 focus:ring-0 sm:text-xl"
                  placeholder="Search ..."
                  autocomplete="off"
                  spellcheck="false"
                  @input="query = ($event.target as HTMLInputElement).value"
                  @keydown="onKeydown" />
              </div>

              <div
                class="flex items-center justify-between px-4 py-2 text-xs text-surface-500 dark:text-surface-400"
                data-testid="search-scope">
                <span>{{ allVersions ? 'Searching every version' : `Searching v${version}` }}</span>
                <label class="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    v-model="allVersions"
                    type="checkbox"
                    class="rounded-xs border-surface-300 text-primary-600 focus:ring-primary-500 dark:bg-surface-800 dark:border-surface-600" />
                  All versions
                </label>
              </div>

              <ul
                v-if="hits.length > 0"
                id="search-results"
                ref="list"
                role="listbox"
                aria-label="Search results"
                class="py-2 overflow-y-auto max-h-96 transform-gpu scroll-py-2 text-sm text-surface-700">
                <template v-for="(hit, index) in hits" :key="hit.id">
                  <li
                    :id="optionId(index)"
                    role="option"
                    :aria-selected="index === active"
                    :class="[
                      'flex cursor-pointer select-none items-start px-4 py-2',
                      index === active && 'bg-primary-600 text-white',
                    ]"
                    @mousemove="active = index"
                    @click="select(hit)">
                    <i
                      :class="[
                        'icon-[heroicons--document-text] h-6 w-6 flex-none mt-1',
                        index === active ? 'text-white' : 'text-surface-800 dark:text-surface-300',
                      ]"
                      aria-hidden="true" />

                    <div class="flex-auto min-w-0 ml-3">
                      <div
                        class="flex items-center justify-between gap-2 text-xs font-semibold truncate"
                        :class="[index === active ? 'text-white' : 'text-primary-600']"
                        data-testid="search-breadcrumb">
                        <span class="truncate">{{ hit.breadcrumb.join(' › ') }}</span>
                        <span v-if="allVersions" class="flex-none">v{{ hit.version }}</span>
                      </div>
                      <h3
                        class="text-base font-semibold truncate"
                        :class="[index === active ? 'text-white' : 'text-surface-800 dark:text-surface-300']">
                        {{ hit.heading }}
                      </h3>
                      <p
                        v-if="hit.snippet.length > 0"
                        class="mt-0.5 line-clamp-2"
                        :class="[index === active ? 'text-white' : 'text-surface-600 dark:text-surface-400']">
                        <template v-for="(part, index) in hit.snippet" :key="index">
                          <mark
                            v-if="part.match"
                            class="px-0.5 rounded-xs bg-primary-200 text-surface-900 dark:bg-primary-500/40 dark:text-white"
                            >{{ part.text }}</mark><template v-else>{{ part.text }}</template>
                        </template>
                      </p>
                    </div>
                  </li>
                </template>
              </ul>

              <div v-if="loading && hits.length === 0" class="px-6 text-sm text-center py-14 sm:px-14">
                <p class="text-surface-600 dark:text-surface-400">Loading the search index …</p>
              </div>

              <div v-if="error" class="px-6 text-sm text-center py-14 sm:px-14">
                <i
                  class="icon-[heroicons--exclamation-triangle] w-10 h-10 mx-auto text-surface-600 dark:text-surface-400"
                  aria-hidden="true" />
                <p class="mt-4 font-semibold text-surface-600 dark:text-surface-400">Search is unavailable</p>
                <p class="mt-2 text-surface-500">{{ error }}</p>
              </div>

              <div v-if="trimmed === '?'" class="px-6 text-sm text-center py-14 sm:px-14">
                <i
                  class="icon-[heroicons--lifebuoy] w-10 h-10 mx-auto text-surface-600 dark:text-surface-400"
                  aria-hidden="true" />
                <p class="mt-2 text-surface-600 dark:text-surface-400">
                  Use this tool to quickly search for<br />
                  documentation across our entire platform.
                </p>
              </div>

              <div v-else-if="showEmpty" class="px-6 text-sm text-center py-14 sm:px-14">
                <i
                  class="icon-[heroicons--exclamation-triangle] w-10 h-10 mx-auto text-surface-600 dark:text-surface-400"
                  aria-hidden="true" />
                <p class="mt-4 font-semibold text-surface-600 dark:text-surface-400">No results found</p>
                <p class="mt-2 text-surface-500">
                  We couldn’t find anything with that term<template v-if="!allVersions"> in v{{ version }}</template
                  >. Please try again.
                </p>
              </div>

              <div
                class="flex w-full items-center text-gray-500/80 bg-surface-50 dark:bg-surface-800 dark:text-surface-400 px-4 py-2.5 text-xs">
                <div class="flex items-center justify-between w-full">
                  <div class="flex items-center justify-start">
                    <kbd
                      class="kbd flex items-center text-gray-500/60 dark:text-surface-400 justify-center mr-1 p-[3px] rounded-[3px]">
                      <svg width="15" height="15" viewBox="0 0 24 24" aria-label="Enter key">
                        <g fill="currentColor" fill-rule="evenodd" clip-rule="evenodd">
                          <path
                            d="M3 14a1 1 0 0 1 1-1h12a3 3 0 0 0 3-3V6a1 1 0 1 1 2 0v4a5 5 0 0 1-5 5H4a1 1 0 0 1-1-1z"></path>
                          <path
                            d="M3.293 14.707a1 1 0 0 1 0-1.414l4-4a1 1 0 0 1 1.414 1.414L5.414 14l3.293 3.293a1 1 0 1 1-1.414 1.414l-4-4z"></path>
                        </g>
                      </svg>
                    </kbd>
                    to select
                    <kbd
                      class="kbd flex ml-2 items-center text-gray-500/60 dark:text-surface-400 justify-center mr-1 p-[3px] rounded-[3px]">
                      <svg width="15" height="15" viewBox="0 0 24 24" aria-label="Arrow down">
                        <path
                          fill="currentColor"
                          d="M12 4a1 1 0 0 1 1 1v11.586l4.293-4.293a1 1 0 0 1 1.414 1.414l-6 6a1 1 0 0 1-1.414 0l-6-6a1 1 0 1 1 1.414-1.414L11 16.586V5a1 1 0 0 1 1-1z"></path>
                      </svg>
                    </kbd>
                    <kbd
                      class="kbd flex items-center text-gray-500/60 dark:text-surface-400 justify-center mr-1 p-[3px] rounded-[3px]">
                      <svg width="15" height="15" viewBox="0 0 24 24" aria-label="Arrow up">
                        <path
                          fill="currentColor"
                          d="M12 4a1 1 0 0 1 .707.293l6 6a1 1 0 0 1-1.414 1.414L13 7.414V19a1 1 0 1 1-2 0V7.414l-4.293 4.293a1 1 0 0 1-1.414-1.414l6-6A1 1 0 0 1 12 4z"></path>
                      </svg>
                    </kbd>
                    to navigate
                    <kbd
                      class="kbd flex items-center text-gray-500/60 dark:text-surface-400 justify-center ml-2 mr-1 p-[3px] rounded-[3px]">
                      <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label="Escape key">
                        <g
                          fill="none"
                          stroke="currentColor"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="1.2">
                          <path
                            d="M13.6167 8.936c-.1065.3583-.6883.962-1.4875.962-.7993 0-1.653-.9165-1.653-2.1258v-.5678c0-1.2548.7896-2.1016 1.653-2.1016.8634 0 1.3601.4778 1.4875 1.0724M9 6c-.1352-.4735-.7506-.9219-1.46-.8972-.7092.0246-1.344.57-1.344 1.2166s.4198.8812 1.3445.9805C8.465 7.3992 8.968 7.9337 9 8.5c.032.5663-.454 1.398-1.4595 1.398C6.6593 9.898 6 9 5.963 8.4851m-1.4748.5368c-.2635.5941-.8099.876-1.5443.876s-1.7073-.6248-1.7073-2.204v-.4603c0-1.0416.721-2.131 1.7073-2.131.9864 0 1.6425 1.031 1.5443 2.2492h-2.956"></path>
                        </g>
                      </svg>
                    </kbd>
                    to close
                  </div>
                  <div class="flex items-center justify-end">
                    <slot name="brand" />
                  </div>
                </div>
              </div>
            </div>
          </DialogPanel>
        </TransitionChild>
      </div>
    </Dialog>
  </TransitionRoot>
</template>
