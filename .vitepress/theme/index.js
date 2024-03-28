import DefaultTheme from 'vitepress/theme';
import Controller from '@/layouts/LayoutController.vue';

import './css/theme.css';

// prettier-ignore
export default {
	extends: DefaultTheme,
	Layout: Controller
}
