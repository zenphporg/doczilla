<script setup>
import AsideOutline from '@/components/Doc/AsideOutline.vue';
import PrevNext from '@/components/Doc/PageFooter.vue';
import ScrollTop from '@/components/Doc/ScrollTop.vue';

const { page } = useData();

const shouldShowOutline = computed(() => {
  return page.value.frontmatter.hasOwnProperty('outline') ? page.value.frontmatter.outline : true;
});
</script>

<template>
  <div>
    <div class="prose max-w-none xl:max-w-[38rem] dark:prose-invert">
      <Content />
    </div>
    <PrevNext />

    <div
      class="fixed bg-white dark:bg-surface-800 z-20 top-[3.3rem] bottom-[50px] right-[max(0px,calc(50%-45rem))] w-[19.5rem] py-10 overflow-y-auto hidden xl:block">
      <div v-if="shouldShowOutline" class="px-8">
        <h2 class="text-sm font-medium uppercase text-surface-800 aside-header dark:text-surface-400">On this page</h2>
        <AsideOutline />
      </div>
    </div>
    <ScrollTop />
  </div>
</template>
