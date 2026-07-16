<script setup lang="ts">
import { useData, withBase } from 'vitepress';
import type { ThemeConfig } from '@/types';
const { theme } = useData<ThemeConfig>();

const useBase = (path: string) => {
  return withBase(path);
};
</script>

<template>
  <a :href="useBase('/')" rel="canonical">
    <img
      v-bind="$attrs"
      class="block dark:hidden transition-all ease-linear duration-300 drop-shadow-[0_10px_10px_color-mix(in_oklab,var(--color-black)_0%,transparent)] hover:drop-shadow-[0_10px_10px_color-mix(in_oklab,var(--color-black)_80%,transparent)]"
      :src="useBase(theme.logo.light)"
      alt="logo" />
    <img
      v-bind="$attrs"
      class="hidden dark:block transition-all ease-linear duration-300 dark:drop-shadow-[0_10px_10px_color-mix(in_oklab,var(--color-amber-500)_0%,transparent)] dark:hover:drop-shadow-[0_10px_10px_color-mix(in_oklab,var(--color-amber-500)_50%,transparent)]"
      :src="useBase(theme.logo.dark)"
      alt="logo" />
  </a>
</template>
