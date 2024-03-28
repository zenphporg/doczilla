<script setup>
import AsideItem from '@/components/Doc/AsideItem.vue';
import { onContentUpdated } from 'vitepress';

const headers = shallowRef([]);

onContentUpdated(() => {
  headers.value = getHeaders();
});

const container = ref();

useActiveAnchor(container);
</script>

<template>
  <div>
    <div class="aside" ref="container">
      <nav class="mt-4">
        <ul class="border-l-2 dark:border-surface-700">
          <AsideItem :headers="headers" />
        </ul>
      </nav>
    </div>
  </div>
</template>
