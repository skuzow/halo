import { addVitePlugin, defineNuxtModule } from 'nuxt/kit';
import Markdown from 'unplugin-vue-markdown/vite';
import type { LegalSection } from '../layers/base/app/types/legal';

type MarkdownIt = Parameters<
  NonNullable<NonNullable<Parameters<typeof Markdown>[0]>['markdownItSetup']>
>[0];

const sectionNumber = /^(\d+)\.\s*/;

const slugifyHeading = (heading: string) =>
  heading
    .replace(sectionNumber, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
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

const exportLegalSections = (md: MarkdownIt) => {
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
        token.attrSet(':columns', String(tableColumns(state.tokens, index)));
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
};

export default defineNuxtModule({
  meta: { name: 'legal-markdown' },
  setup(_options, nuxt) {
    nuxt.options.vite.vue = {
      ...nuxt.options.vite.vue,
      include: [/\.vue$/, /\.md$/]
    };

    addVitePlugin(
      Markdown({ wrapperDiv: false, markdownItSetup: exportLegalSections })
    );
  }
});
