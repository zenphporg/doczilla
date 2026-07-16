<script setup lang="ts">
import { computed } from 'vue';
import { useData } from 'vitepress';
import ThemeSwitcher from '@/components/Doc/ThemeSwitcher.vue';
import Search from '@/components/Home/Search.vue';
import GitlabLink from '@/components/Doc/GitlabLink.vue';
import GitHubLink from '@/components/Doc/GitHubLink.vue';
import TwitterLink from '@/components/Doc/TwitterLink.vue';
import type { ThemeConfig } from '@/types';

const { theme } = useData<ThemeConfig>();

const shouldShowGitlabLink = computed(() => Boolean(theme.value.gitlabUrl));
const shouldShowGitHubLink = computed(() => Boolean(theme.value.githubUrl));
const shouldShowTwitterLink = computed(() => Boolean(theme.value.twitterUrl));
</script>

<template>
  <header class="bg-transparent w-full z-20 h-[3.3rem] flex-none">
    <div class="px-4 mx-auto h-[3.3rem] flex items-center justify-between">
      <div class="flex justify-start w-full">
        <ClientOnly>
          <Search />
        </ClientOnly>
      </div>
      <GitlabLink v-if="shouldShowGitlabLink" class="mr-4" />
      <GitHubLink v-if="shouldShowGitHubLink" class="mr-4" />
      <TwitterLink v-if="shouldShowTwitterLink" class="mr-4" />
      <ThemeSwitcher />
    </div>
  </header>
</template>
