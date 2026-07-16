import type { Theme } from 'vitepress';
import Controller from '@/layouts/LayoutController.vue';

import './css/theme.css';

export default {
  Layout: Controller,
} satisfies Theme;
