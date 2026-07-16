<script setup lang="ts">
import { computed } from 'vue';
import { useData } from 'vitepress';
import AsideOutline from '@/components/Doc/AsideOutline.vue';
import PrevNext from '@/components/Doc/PageFooter.vue';
import type { ThemeConfig } from '@/types';

const { page, theme } = useData<ThemeConfig>();

const shouldShowOutline = computed(() => {
  return page.value.frontmatter.hasOwnProperty('outline') ? page.value.frontmatter.outline : true;
});

const shouldShowPrevNext = computed(() => {
  const sidebar = theme.value.sidebar;
  for (const path in sidebar) {
    if (Array.isArray(sidebar[path])) {
      for (const block of sidebar[path]) {
        if ('items' in block && Array.isArray(block.items) && block.items.length > 1) {
          return true;
        }
      }
    }
  }
  return false;
});
</script>
<template>
  <div class="grid grid-cols-noline xl:grid-cols-outline grid-rows-content">
    <div class="z-10 col-start-1 col-end-2 row-start-1 row-end-2 px-10 py-10 content max-w-none">
      <Content />
    </div>
    <div class="col-start-2 col-end-3 row-start-1 row-end-3">
      <template v-if="shouldShowOutline">
        <AsideOutline />
      </template>
    </div>
    <div class="col-start-1 col-end-2 row-start-2 row-end-3">
      <PrevNext v-if="shouldShowPrevNext" />
    </div>
  </div>
</template>
