import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { SITE_NAME, SITE_URL } from './app/constants/site';
import { LAYER_LOCALES } from './i18n/layerLocales';

const SHARE_PICTURE = `${SITE_URL}/images/website.png`;

const currentDir = dirname(fileURLToPath(import.meta.url));

export default defineNuxtConfig({
  app: {
    head: {
      meta: [
        { property: 'og:site_name', content: SITE_NAME },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: SHARE_PICTURE },
        { property: 'og:image:type', content: 'image/png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:site', content: '@skuzow' },
        { name: 'twitter:creator', content: '@skuzow' },
        { name: 'twitter:image', content: SHARE_PICTURE }
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ]
    }
  },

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
