import { computed } from 'vue';
import { useData } from 'vitepress';
import type { ThemeConfig } from '@/types';

export function useEditLink() {
  const { theme, page } = useData<ThemeConfig>();

  return computed(() => {
    const { text = 'Edit this page', pattern = '' } = theme.value.editLink ?? {};
    const url = typeof pattern === 'function' ? pattern(page.value) : pattern.replace(/:path/g, page.value.filePath);

    return { url, text };
  });
}
