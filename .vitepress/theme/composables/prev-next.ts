import { computed } from 'vue';
import { useData } from 'vitepress';
import { isActive } from './outline';
import { getFlatSideBarLinks } from '@/support/sidebar.js';
import type { SidebarItem, ThemeConfig } from '@/types';

export function usePrevNext() {
  const { page, theme } = useData<ThemeConfig>();

  const activeMenu = computed(() => {
    const menu = page.value.filePath.split('/')[0];
    return `/${menu}/`;
  });

  const sidebar = computed<SidebarItem[]>(() => {
    const groups = theme.value.sidebar[activeMenu.value] ?? [];
    return groups.length ? getFlatSideBarLinks(groups) : [];
  });

  return computed(() => {
    const candidates = sidebar.value;
    const index = candidates.findIndex((link) => isActive(page.value.relativePath, link.link));

    const prev = index > 0 ? { text: candidates[index - 1].text, link: candidates[index - 1].link } : undefined;
    const next =
      index >= 0 && index < candidates.length - 1
        ? { text: candidates[index + 1].text, link: candidates[index + 1].link }
        : undefined;

    return { prev, next };
  });
}
