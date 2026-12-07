<script lang="ts" setup>
import LegalNoticeEn, {
  sections as legalNoticeEnSections
} from '~/legal/legal-notice.en.md';
import LegalNoticeEs, {
  sections as legalNoticeEsSections
} from '~/legal/legal-notice.es.md';

definePageMeta({ i18n: { paths: { es: '/aviso-legal' } } });

const { t } = useI18n();

useSeoMeta({
  title: () => t('legal.legalNotice.title'),
  description: () => t('legal.legalNotice.description')
});
</script>

<template>
  <LegalArticle
    :title="$t('legal.legalNotice.title')"
    updated="2026-12-07"
    :content="{
      en: { body: LegalNoticeEn, sections: legalNoticeEnSections },
      es: { body: LegalNoticeEs, sections: legalNoticeEsSections }
    }"
  />
</template>
