import { computed, type Ref } from 'vue';
import { useData } from 'vitepress';
import { isActive } from './outline';
import type { SidebarItem, ThemeConfig } from '@/types';

export function useSidebarControl(item: Ref<SidebarItem>) {
  const { page, site } = useData<ThemeConfig>();

  const isActiveLink = computed(() => {
    return isActive(site.value.base.replace('/', '') + page.value.relativePath, item.value.link);
  });

  return {
    isActiveLink,
  };
}
