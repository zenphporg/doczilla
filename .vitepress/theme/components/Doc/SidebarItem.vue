<script setup>
const props = defineProps({
  item: Object,
});

const { isActiveLink } = useSidebarControl(computed(() => props.item));
</script>

<template>
  <a
    :href="item.link"
    class="flex items-start py-1 pl-4 text-sm font-medium border-l dark:font-normal hover:text-surface-950 dark:text-surface-300 dark:hover:text-surface-500 focus:text-primary-700 dark:focus:text-primary-500 border-surface-300/50 dark:border-surface-800 hover:border-primary-700 dark:hover:border-surface-700 focus:border-primary-700 dark:focus:border-primary-500"
    :class="{
      'text-surface-800': !isActiveLink,
      'text-primary-700 border-primary-700 dark:text-primary-500 dark:border-primary-500': isActiveLink,
    }">
    {{ item.text }}
  </a>
</template>
