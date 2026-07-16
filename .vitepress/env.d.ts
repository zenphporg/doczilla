/// <reference types="vite/client" />

// Injected by VitePress at build time from themeConfig.search.provider. Not a runtime
// import — see Doc/Search.vue, which uses it to pick the search box at compile time.
declare const __VP_LOCAL_SEARCH__: boolean;

// navigator.userAgentData is still not in TypeScript's DOM lib. SearchButton uses it
// to decide between ⌘ and Ctrl, with a userAgent fallback for browsers without it.
interface NavigatorUAData {
  platform: string;
  getHighEntropyValues(hints: string[]): Promise<{ platform: string }>;
}

interface Navigator {
  userAgentData?: NavigatorUAData;
}
