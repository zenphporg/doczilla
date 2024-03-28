import { getFlatSideBarLinks } from '@/support/sidebar.js';

export function usePrevNext() {
  const { page, theme } = useData();

  const activeMenu = computed(() => {
    let menu = page.value.filePath.split('/')[0];

    return `/${menu}/`;
  });

  const sidebar = computed(() => {
    return theme.value.sidebar[activeMenu.value];
  });

  return computed(() => {
    const candidates = getFlatSideBarLinks(sidebar.value);

    const index = candidates.findIndex((link) => {
      return isActive(page.value.relativePath, link.link);
    });

    const prev = candidates[index - 1]
      ? { text: candidates[index - 1].text, link: candidates[index - 1].link }
      : undefined;
    const next = candidates[index + 1]
      ? { text: candidates[index + 1].text, link: candidates[index + 1].link }
      : undefined;

    return { prev, next };
  });
}
