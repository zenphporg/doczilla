<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue';
import { onKeyStroke } from '@vueuse/core';
import SearchButton from '@/components/Doc/SearchButton.vue';

const SearchBox = computed(() => {
  return __VP_LOCAL_SEARCH__
    ? defineAsyncComponent(() => import('@/components/Doc/LocalSearchBox.vue'))
    : defineAsyncComponent(() => import('@/components/Doc/MeilisearchBox.vue'));
});

function isEditingContent(event: KeyboardEvent) {
  const element = event.target as HTMLElement;
  const tagName = element.tagName;
  return element.isContentEditable || tagName === 'INPUT' || tagName === 'SELECT' || tagName === 'TEXTAREA';
}

const showSearch = ref(false);

onKeyStroke('k', (event) => {
  if (event.ctrlKey || event.metaKey) {
    event.preventDefault();
    showSearch.value = true;
  }
});

onKeyStroke('/', (event) => {
  if (!isEditingContent(event)) {
    event.preventDefault();
    showSearch.value = true;
  }
});

// LocalSearchBox starts loading its index on the way to the button; MeilisearchBox has none.
const box = ref<{ warm?: () => void } | null>(null);
const warm = () => box.value?.warm?.();

const handleClose = () => {
  showSearch.value = false;
};
</script>

<template>
  <div class="ml-0">
    <SearchButton @click="showSearch = true" @pointerenter="warm" @focusin="warm" />
    <component :is="SearchBox" ref="box" :open="showSearch" @close="handleClose" />
  </div>
</template>
