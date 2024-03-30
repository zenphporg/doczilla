<script setup>
import Page from '@/components/Doc/Page.vue';
import Sidebar from '@/components/Doc/Sidebar.vue';
import Header from '@/components/Doc/Header.vue';
import ScrollTop from '@/components/Doc/ScrollTop.vue';
import Logo from '@/components/Doc/Logo.vue';
import Footer from '@/components/Doc/Footer.vue';

const slug = ref('');

const router = useRouter();
const { site, theme } = useData();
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
  <div class="container h-screen max-w-full min-h-screen bg-white dark:bg-surface-900/50">
    <div class="relative grid h-screen grid-cols-small lg:grid-cols-large grid-rows-layout">
      <div
        class="col-[1_/_2] row-[1_/_4] hidden bg-surface-200 dark:bg-surface-950 z-20 inset-0 lg:block fixed top-0 pt-4 right-auto px-5 pb-10 overflow-y-auto">
        <Logo class="flex-shrink-0 w-[248px] mb-6" :alt="site.title" />
        <Sidebar :version="slug" />
      </div>
      <div
        class="col-[2_/_3] row-[1_/_2] z-30 fixed left-0 lg:left-[18rem] top-0 right-0 backdrop-blur bg-white/80 dark:bg-surface-900/80">
        <Header :version="slug" />
      </div>
      <Page />
      <div class="col-[2_/_3] row-[3_/_4]">
        <Footer />
      </div>
    </div>
  </div>
  <ScrollTop />
</template>
