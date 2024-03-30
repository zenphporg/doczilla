<script setup>
import AsideOutline from '@/components/Doc/AsideOutline.vue';
import PrevNext from '@/components/Doc/PageFooter.vue';
import NotFound from '@/components/Doc/NotFound.vue';

const { page, theme } = useData();

const shouldShowOutline = computed(() => {
  return page.value.frontmatter.hasOwnProperty('outline') ? page.value.frontmatter.outline : true;
});

const shouldShowPrevNext = computed(() => {
  const sidebar = theme.value.sidebar;
  for (const path in sidebar) {
    if (Array.isArray(sidebar[path])) {
      for (const block of sidebar[path]) {
        if (block.items && Array.isArray(block.items) && block.items.length > 1) {
          return true;
        }
      }
    }
  }
  return false;
});
</script>
<template>
  <div
    class="col-[2_/_3] row-[2_/_3] relative bg-white dark:bg-surface-800 grid grid-cols-noline xl:grid-cols-outline grid-rows-content lg:border-l border-surface-200 dark:border-surface-700">
    <div class="col-[1_/_2] row-[1_/_2] z-10 prose max-w-none dark:prose-invert px-10 py-10">
      <NotFound v-if="page.isNotFound" />
      <Content v-else />
    </div>
    <div class="col-[2_/_3] row-[1_/_3] px-8">
      <template v-if="shouldShowOutline">
        <AsideOutline />
      </template>
    </div>
    <div class="col-[1_/_2] row-[2_/_3]">
      <PrevNext v-if="shouldShowPrevNext" />
    </div>
  </div>
</template>
