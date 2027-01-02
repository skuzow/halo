import { SITE_NAME, SITE_URL } from './layers/base/app/constants/site';

export default defineNuxtConfig({
  compatibilityDate: '2026-10-23',
  devtools: { enabled: true },

  modules: [
    '@nuxtjs/color-mode',
    '@nuxt/eslint',
    '@nuxtjs/i18n',
    '@nuxtjs/robots',
    '@nuxtjs/sitemap',
    'nitro-cloudflare-dev'
  ],

  colorMode: {
    preference: 'system',
    fallback: 'dark'
  },

  i18n: {
    baseUrl: SITE_URL,
    defaultLocale: 'en',
    locales: [
      {
        code: 'en',
        language: 'en-US',
        name: 'English',
        file: 'en-US.json'
      },
      {
        code: 'es',
        language: 'es-ES',
        name: 'Español',
        file: 'es-ES.json'
      }
    ]
  },

  site: {
    url: SITE_URL,
    name: SITE_NAME,
    indexable: false
  },

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true
    },
    typescript: {
      tsConfig: {
        include: ['../worker-configuration.d.ts']
      }
    }
  }
});
