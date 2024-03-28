<script setup>
import Page from '@/components/Doc/Page.vue';
import Sidebar from '@/components/Doc/Sidebar.vue';
import Header from '@/components/Doc/Header.vue';
import Logo from '@/components/Doc/Logo.vue';
import NotFound from '@/components/Doc/NotFound.vue';
import Footer from '@/components/Doc/Footer.vue';

const slug = ref('');

const router = useRouter();
const { site, page, theme } = useData();
const { updateVersionFromPath } = useVersion();
const defaultVersion = theme.value.defaults?.version;

// prettier-ignore
watch(() => router.route.path, (newPath) => {
  const path = newPath.split('/')[1];

  slug.value = path
    ? `/${path}/`
    : `/${defaultVersion}/`;

  updateVersionFromPath(newPath);
}, { immediate: true });
</script>

<template>
  <Header :version="slug" />
  <div class="relative">
    <slot name="background" />
    <div class="relative z-10 w-full lg:max-w-[90rem] mx:0 lg:mx-auto lg:pl-8">
      <div
        class="hidden bg-surface-200 lg:pr-8 dark:bg-surface-950 lg:block fixed z-20 inset-0 w-[19.5rem] top-0 pt-4 left-[max(0px,calc(50%-45rem))] right-auto px-8 pb-10 overflow-y-auto">
        <Logo class="flex-shrink-0 w-[248px] mb-6 text-surface-500 dark:text-white" :alt="site.title" />

        <!-- Desktop Sidebar -->
        <Sidebar :version="slug" />
      </div>
      <div class="lg:pl-[17.5rem]">
        <div
          class="bg-white dark:bg-surface-800 min-h-[calc(100vh_-_90px)] box-border; px-6 lg:px-0 lg:border-l border-surface-200 dark:border-surface-700 lg:pl-12 w-full mx-auto pt-10 lg:max-w-none lg:mx-0 xl:mr-[15.5rem] lg:pr-16 pb-12">
          <NotFound v-if="page.isNotFound" />
          <Page v-else />
        </div>
        <Footer />
      </div>
    </div>
  </div>
</template>
