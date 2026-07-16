<script setup lang="ts">
import type { NavItem } from '@/types';

defineProps<{ item: NavItem }>();
</script>

<template>
  <a
    :href="item.link"
    class="text-lg font-light transition-colors duration-500 text-surface-600 hover:text-primary-500 dark:text-surface-400 dark:hover:text-primary-500"
    :class="{ 'external-link-icon': item.target && item.target === '_blank' }">
    {{ item.text }}
  </a>
</template>
