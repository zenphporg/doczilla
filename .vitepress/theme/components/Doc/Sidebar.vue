<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useData, useRouter, withBase } from 'vitepress';
import SidebarItem from '@/components/Doc/SidebarItem.vue';
import Logo from '@/components/Doc/Logo.vue';
import type { SidebarEntry, SidebarGroup, ThemeConfig } from '@/types';

const { site, theme } = useData<ThemeConfig>();
const { route } = useRouter();

const props = defineProps({
  version: {
    type: String,
    required: true,
  },
});

const menuVersion = computed(() => {
  return props.version || theme.value.defaults?.version;
});

const sidebar = computed(() => {
  return theme.value.sidebar[menuVersion.value];
});

const isGroup = (entry: SidebarEntry): entry is SidebarGroup => Array.isArray((entry as SidebarGroup).items);

const sidebarItems = computed(() =>
  (Array.isArray(sidebar.value) ? sidebar.value : []).map((entry) =>
    isGroup(entry)
      ? { text: entry.text, items: entry.items.map((i) => ({ ...i, link: withBase(i.link) })), link: undefined }
      : { text: entry.text, items: undefined, link: withBase(entry.link) }
  )
);

const nav = ref<HTMLElement | null>(null);

// When the page changes from outside the sidebar (search, a link in the page, a direct load),
// scroll the sidebar so the current page's group sits at its top. A link already in view stays put.
function revealCurrent() {
  const link = nav.value?.querySelector<HTMLElement>('a[aria-current="page"]');
  if (!link || !link.offsetParent) return;
  let box = nav.value?.parentElement ?? null;
  while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  if (!box) return;
  const view = box.getBoundingClientRect();
  const at = link.getBoundingClientRect();
  if (at.top >= view.top && at.bottom <= view.bottom) return;
  // positions within the sidebar's scrolled content
  const scrolled = box.scrollTop;
  const y = (el: Element) => el.getBoundingClientRect().top - view.top + scrolled;
  const linkTop = y(link);
  const linkBottom = linkTop + at.height;
  const group = link.closest('[data-sidebar-group]');
  const first = group !== null && group === nav.value?.querySelector('[data-sidebar-group]');
  const gap = 16;
  // the first group goes back to the very top, logo and all
  let top = first ? 0 : (group ? y(group) : linkTop) - gap;
  // a group taller than the sidebar: put the link a third of the way down instead
  if (linkBottom - top > box.clientHeight) top = linkTop - box.clientHeight / 3;
  box.scrollTop = Math.max(0, top);
}

onMounted(revealCurrent);
watch(
  () => route.path,
  () => nextTick(revealCurrent),
  { flush: 'post' }
);
</script>

<template>
  <nav class="flex flex-col gap-6" ref="nav">
    <Logo class="lg:hidden flex-shrink-0 w-[248px] mb-2" :alt="site.title" />
    <div v-for="entry in sidebarItems" :key="entry.text" data-sidebar-group>
      <div v-if="entry.items">
        <span class="font-semibold text-surface-800 dark:text-surface-200">
          {{ entry.text }}
        </span>
        <div v-if="entry.items.length" class="mt-2">
          <SidebarItem v-for="subItem in entry.items" :key="subItem.text" :item="subItem" :entry="route.path" />
        </div>
      </div>
      <div v-else>
        <a
          :href="entry.link"
          class="block text-sm font-medium text-surface-600 dark:text-surface-400 hover:text-surface-900 dark:hover:text-white">
          {{ entry.text }}
        </a>
      </div>
    </div>
  </nav>
</template>
