import 'dotenv/config';
import { defineConfigWithTheme } from 'vitepress';
import MarkdownItContainer from 'markdown-it-container';
import type Token from 'markdown-it/lib/token.mjs';
import { versions } from './theme/data/versions.ts';
import { sidebar } from './theme/data/sidebar.ts';
import viteConfig from '../vite.config.ts';
import { searchMeta } from './search-meta.ts';
import { newestVersion } from './version-names.ts';
import { searchIndexDevServer } from './search-dev.ts';

const defaultVersion = newestVersion(versions.map((v) => v.text)) ?? 'main';

export default defineConfigWithTheme({
  title: 'Docs Starter',
  description: 'Use this package for your Tailwind styled documentation.',
  base: '/',
  cleanUrls: true,
  srcDir: './src',
  // webhook.sh builds into a staging folder and swaps it in only once search has succeeded.
  outDir: process.env.DOCZILLA_OUT_DIR || './dist',
  markdown: {
    lineNumbers: true,
    image: {
      lazyLoading: true,
    },
    theme: {
      light: 'aurora-x',
      dark: 'aurora-x',
    },
    anchor: {
      level: [2, 3],
    },
    config(md) {
      md.use(MarkdownItContainer, 'abstract', {
        validate: function (params: string) {
          return !!params.trim().match(/^abstract\s+(.*)$/);
        },
        render: function (tokens: Token[], idx: number) {
          var m = tokens[idx].info.trim().match(/^abstract\s+(.*)$/);

          if (tokens[idx].nesting === 1) {
            let title = m && m[1] ? md.utils.escapeHtml(m[1]) : '';
            title = title.toUpperCase();

            return '<div class="custom-block abstract">\n' + `  <p class="custom-block-title">${title}</p>\n`;
          } else {
            return '</div>\n';
          }
        },
      });
    },
  },
  ignoreDeadLinks: true,
  // anchor jumps land each heading's top border at the header's bottom edge (see .doc-scroll-offset)
  scrollOffset: { selector: '.doc-scroll-offset', padding: 0 },
  // Frontmatter the search scraper needs but the page does not render: see search-meta.ts.
  transformHead: ({ pageData }) => searchMeta(pageData.relativePath, pageData.frontmatter),
  themeConfig: {
    logo: {
      light: '/logo.svg',
      dark: '/logo.svg',
    },
    nav: [
      {
        text: 'Godzilla Demo',
        link: '/demo/',
      },
      {
        text: 'Vitepress',
        link: 'https://vitepress.dev/guide/what-is-vitepress',
        target: '_blank',
        rel: 'noopener noreferrer',
      },
    ],
    sidebar: sidebar,
    versions: versions,
    defaults: {
      version: defaultVersion,
      page: '/',
    },
    copyright: 'Jetstream Labs, LLC',
    githubUrl: 'https://github.com/zenphporg/doczilla',
    twitterUrl: 'https://twitter.com/secondmanveran',
    search: {
      provider: process.env.SEARCH_TYPE, // local or meilisearch only
      options: {
        placeholder: 'Search ...',
        host: process.env.SEARCH_HOST,
        apiKey: process.env.SEARCH_KEY,
        indexName: process.env.INDEX_NAME,
      },
    },
  },
  vite: {
    ...viteConfig,
    plugins: [...(viteConfig.plugins ?? []), searchIndexDevServer()],
  },
  head: [
    ['link', { rel: 'preconnect', href: 'https://fonts.bunny.net' }],
    [
      'link',
      {
        rel: 'stylesheet',
        href: 'https://fonts.bunny.net/css?family=poppins:300,400,500,600,700,800,900&display=swap',
      },
    ],
    [
      'link',
      {
        rel: 'apple-touch-icon',
        sizes: '180x180',
        href: '/apple-touch-icon.png',
      },
    ],
    [
      'link',
      {
        rel: 'icon',
        sizes: '16x16',
        type: 'image/png',
        href: '/favicon-16x16.png',
      },
    ],
    [
      'link',
      {
        rel: 'icon',
        sizes: '32x32',
        type: 'image/png',
        href: '/favicon-32x32.png',
      },
    ],
    [
      'link',
      {
        rel: 'mask-icon',
        href: '/safari-pinned-tab.svg',
        color: '#5bbad5',
      },
    ],
    [
      'link',
      {
        rel: 'manifest',
        href: '/site.webmanifest',
      },
    ],
    [
      'meta',
      {
        name: 'msapplication-TileColor',
        content: '#44403c',
      },
    ],
    [
      'meta',
      {
        name: 'msapplication-TileImage',
        content: '/mstile-150x150.png',
      },
    ],
    [
      'meta',
      {
        name: 'theme-color',
        content: '#ffffff',
      },
    ],
    [
      'meta',
      {
        property: 'og:image',
        content: '/social-share.png',
      },
    ],
    [
      'meta',
      {
        property: 'twitter:card',
        content: '/summary_large_image',
      },
    ],
    [
      'meta',
      {
        property: 'twitter:image',
        content: '/social-share.png',
      },
    ],
  ],
});
