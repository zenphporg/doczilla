import { onMounted, onUnmounted, onUpdated, type Ref } from 'vue';
import { throttleAndDebounce } from '@/support/utils.js';

const PAGE_OFFSET = 65;

const ACTIVE_CLASSES = ['!text-primary-500', '!border-primary-500'];

export interface Header {
  title: string;
  link: string;
  level: number;
  children?: Header[];
}

/** `false` disables the outline; a bare number is ignored in favour of the default range. */
export type HeaderRange = [number, number] | number | false;

export function getHeaders(range: HeaderRange = [1, 6]): Header[] {
  if (typeof document === 'undefined') {
    return [];
  }

  const headers = [...document.querySelectorAll<HTMLElement>('.content h2,h3,h4,h5,h6')]
    .filter((el) => el.id && el.hasChildNodes())
    .map((el) => ({
      title: serializeHeader(el),
      link: '#' + el.id,
      level: Number(el.tagName[1]),
    }));

  return resolveHeaders(headers, range);
}

function serializeHeader(h: Element): string {
  let ret = '';

  for (const node of h.childNodes) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;

      if (el.classList.contains('VPBadge') || el.classList.contains('header-anchor')) {
        continue;
      }

      ret += el.textContent ?? '';
    } else if (node.nodeType === Node.TEXT_NODE) {
      ret += node.textContent ?? '';
    }
  }

  return ret.trim();
}

export function resolveHeaders(headers: Header[], range: HeaderRange = [2, 6]): Header[] {
  if (range === false) {
    return [];
  }

  const [high, low] = Array.isArray(range) ? range : [2, 6];
  const inRange = headers.filter((h) => h.level >= high && h.level <= low);
  const ret: Header[] = [];

  outer: for (let i = 0; i < inRange.length; i++) {
    const cur = inRange[i];

    if (i === 0) {
      ret.push(cur);
      continue;
    }

    for (let j = i - 1; j >= 0; j--) {
      const prev = inRange[j];

      if (prev.level < cur.level) {
        (prev.children ??= []).push(cur);
        continue outer;
      }
    }

    ret.push(cur);
  }

  return ret;
}

export const HASH_RE = /#.*$/;
export const EXT_RE = /(index)?\.(md|html)$/;

export function isActive(currentPath: string, matchPath?: string): boolean {
  if (matchPath === undefined) {
    return false;
  }

  return normalize(matchPath) === normalize(`/${currentPath}`);
}

function normalize(path: string): string {
  return decodeURI(path).replace(HASH_RE, '').replace(EXT_RE, '');
}

export function useActiveAnchor(container: Ref<HTMLElement | null | undefined>) {
  const onScroll = throttleAndDebounce(setActiveLink, 100);

  let prevActiveLink: HTMLAnchorElement | null = null;

  onMounted(() => {
    requestAnimationFrame(setActiveLink);
    window.addEventListener('scroll', onScroll);
  });

  onUpdated(() => {
    activateLink(location.hash);
  });

  onUnmounted(() => {
    window.removeEventListener('scroll', onScroll);
  });

  function setActiveLink() {
    const el = container.value;

    if (!el) {
      return;
    }

    const links = [...el.querySelectorAll<HTMLAnchorElement>('.outline-link')];
    const anchors = [...document.querySelectorAll<HTMLAnchorElement>('.content .header-anchor')].filter((anchor) =>
      links.some((link) => link.hash === anchor.hash && anchor.offsetParent !== null)
    );

    const isBottom = Math.abs(window.scrollY + window.innerHeight - document.body.offsetHeight) < 1;
    const isTop = window.scrollY <= PAGE_OFFSET;

    if (isTop) {
      clearActiveLink();
      return;
    }

    if (anchors.length && isBottom) {
      activateLink(anchors[anchors.length - 1].hash);
      return;
    }

    for (let i = 0; i < anchors.length; i++) {
      const [active, hash] = isAnchorActive(anchors[i], anchors[i + 1]);

      if (active) {
        activateLink(hash);
        return;
      }
    }
  }

  function clearActiveLink() {
    prevActiveLink?.classList.remove(...ACTIVE_CLASSES);
    prevActiveLink = null;
  }

  function activateLink(hash: string | null) {
    prevActiveLink?.classList.remove(...ACTIVE_CLASSES);

    if (hash !== null) {
      prevActiveLink =
        container.value?.querySelector<HTMLAnchorElement>(`a[href="${decodeURIComponent(hash)}"]`) ?? null;
    }

    prevActiveLink?.classList.add(...ACTIVE_CLASSES);
  }
}

function getAnchorTop(anchor: HTMLAnchorElement): number {
  const parent = anchor.parentElement;

  // Header anchors are always rendered inside their heading. If that ever stops being
  // true, treat the anchor as unreachable rather than throwing on a null parent.
  return parent ? parent.offsetTop - PAGE_OFFSET : Number.POSITIVE_INFINITY;
}

function isAnchorActive(anchor: HTMLAnchorElement, nextAnchor?: HTMLAnchorElement): [boolean, string | null] {
  const scrollTop = window.scrollY;

  if (scrollTop < getAnchorTop(anchor)) {
    return [false, null];
  }

  if (!nextAnchor || scrollTop < getAnchorTop(nextAnchor)) {
    return [true, anchor.hash];
  }

  return [false, null];
}
