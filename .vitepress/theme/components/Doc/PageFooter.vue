<script setup>
import { withBase } from 'vitepress';
import PrevNextLink from '@/components/Doc/PrevNextLink.vue';

const { theme } = useData();

const editLink = useEditLink();
const control = usePrevNext();

const hasEditLink = computed(() => {
  return theme.value.editLink && theme.value.editLink !== false;
});

const useBase = (path) => {
  return withBase(path);
};
</script>

<template>
  <div class="mt-10 border-t border-surface-200 dark:border-surface-700">
    <!-- Prev/Next Links -->
    <div v-if="control.prev?.link || control.next?.link" class="flex items-center w-full xl:w-[38rem] pt-8">
      <PrevNextLink v-if="control.prev?.link" :href="useBase(control.prev?.link ?? '')" class="justify-start w-1/2">
        <template #preLabel>
          <div class="flex items-start">
            <div>
              <div class="mb-1 pl-4 text-xs font-[650] uppercase text-primary-600">Previous</div>
              <div class="flex items-center justify-start text-surface-700 dark:text-surface-400">
                <i
                  class="icon-[heroicons--chevron-right-solid] mr-2 rotate-180 shrink-0 fill-surface-700 dark:fill-surface-400" />
                <span>{{ control.prev.text }}</span>
              </div>
            </div>
          </div>
        </template>
      </PrevNextLink>

      <PrevNextLink
        v-if="control.next?.link"
        :href="useBase(control.next?.link ?? '')"
        class="justify-end"
        :class="[control.prev?.link ? 'w-1/2' : 'w-full']">
        <template #postLabel>
          <div class="flex-row items-end">
            <div>
              <div class="mb-1 pr-4 text-right text-xs font-[650] uppercase text-primary-600">Next</div>
              <div class="flex items-center justify-end text-surface-700 dark:text-surface-400">
                <span>{{ control.next.text }}</span>
                <i class="icon-[heroicons--chevron-right-solid] ml-2 shrink-0 text-surface-700 dark:text-surface-400" />
              </div>
            </div>
          </div>
        </template>
      </PrevNextLink>
    </div>

    <!-- Edit on GitHub Link -->
    <p class="pt-6 text-center" v-if="hasEditLink">
      <a
        :href="editLink.url"
        class="text-xs text-surface-500 hover:text-surface-700 dark:text-surface-500 dark:hover:text-surface-300">
        {{ editLink.text }}
      </a>
    </p>
  </div>
</template>
