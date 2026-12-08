import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { LAYER_LOCALES } from './i18n/layerLocales';

const currentDir = dirname(fileURLToPath(import.meta.url));

export default defineNuxtConfig({
  css: [join(currentDir, './app/assets/css/tailwind.css')],
  vite: {
    plugins: [tailwindcss()]
  },

  modules: ['shadcn-nuxt'],

  shadcn: {
    prefix: 'Ui',
    componentDir: join(currentDir, './app/components/ui')
  },

  i18n: {
    locales: LAYER_LOCALES
  },

  imports: {
    dirs: ['lib']
  }
});
