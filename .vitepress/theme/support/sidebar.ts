import type { SidebarEntry, SidebarGroup, SidebarItem } from '@/types';

/**
 * Flatten sidebar groups down to the links inside them, in order — the sequence
 * `usePrevNext` walks to find the previous/next page.
 *
 * A bare top-level entry (a `nav.json` item with no `items`) contributes nothing:
 * it is a standalone link in the sidebar, not part of a group's page sequence.
 */
export function getFlatSideBarLinks(menuBlocks: SidebarEntry[]): SidebarItem[] {
  const links: SidebarItem[] = [];

  // sidebar.js is generated from whatever nav.json holds, so keep the runtime guard.
  if (!Array.isArray(menuBlocks)) {
    console.error('menuBlocks is not iterable:', menuBlocks);
    return links;
  }

  for (const block of menuBlocks) {
    if (Array.isArray((block as SidebarGroup).items)) {
      links.push(...(block as SidebarGroup).items);
    }
  }

  return links;
}
