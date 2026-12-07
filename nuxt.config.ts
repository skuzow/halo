import Markdown from 'unplugin-vue-markdown/vite';
import type { LegalSection } from './layers/base/app/types/legal';

const SITE_URL = 'https://halo.skuzow.com';

const sectionNumber = /^(\d+)\.\s*/;

const slugifyHeading = (heading: string) =>
  heading
    .replace(sectionNumber, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const tableColumns = (tokens: { type: string }[], tableOpen: number) => {
  const rowClose = tokens.findIndex(
    (token, index) => index > tableOpen && token.type === 'tr_close'
  );

  return tokens
    .slice(tableOpen, rowClose)
    .filter((token) => token.type === 'th_open').length;
};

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

  vite: {
    vue: {
      include: [/\.vue$/, /\.md$/]
    },
    plugins: [
      Markdown({
        wrapperDiv: false,
        markdownItSetup: (md) => {
          md.core.ruler.push('legal_sections', (state) => {
            const sections: LegalSection[] = [];
            /* why: unplugin-vue-markdown exports each frontmatter key, so pages import the section list as `sections` */
            state.env.frontmatter = { ...state.env.frontmatter, sections };

            let sectionTitle = '';

            state.tokens.forEach((token, index) => {
              if (token.type === 'table_open' || token.type === 'table_close') {
                token.tag = 'LegalTable';
              }
              if (token.type === 'table_open') {
                token.attrSet('caption', sectionTitle);
                token.attrSet(
                  ':columns',
                  String(tableColumns(state.tokens, index))
                );
              }
              if (token.type === 'th_open') token.attrSet('scope', 'col');

              const inline = state.tokens[index + 1];
              if (token.type !== 'heading_open' || !inline) return;

              const id = slugifyHeading(inline.content);
              token.attrSet('id', id);

              const number = sectionNumber.exec(inline.content)?.[1];
              const text = inline.children?.[0];
              const close = state.tokens[index + 2];
              if (token.tag !== 'h2' || !number || !text || !close) return;

              text.content = text.content.replace(sectionNumber, '');
              const paddedNumber = number.padStart(2, '0');
              const title = (inline.children ?? [])
                .map((child) => child.content)
                .join('');
              sections.push({ number: paddedNumber, title, id });
              sectionTitle = title;

              token.tag = 'LegalHeading';
              token.attrSet('number', paddedNumber);
              close.tag = 'LegalHeading';
            });
          });
        }
      })
    ]
  },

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
    name: 'Halo',
    indexable: false
  },

  nitro: {
    preset: 'cloudflare_module',
    cloudflare: {
      deployConfig: true,
      nodeCompat: true
    }
  }
});
