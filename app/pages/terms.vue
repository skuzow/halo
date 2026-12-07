<script lang="ts" setup>
import TermsEn, { sections as termsEnSections } from '~/legal/terms.en.md';
import TermsEs, { sections as termsEsSections } from '~/legal/terms.es.md';

definePageMeta({ i18n: { paths: { es: '/terminos' } } });

const { t } = useI18n();

useSeoMeta({
  title: () => t('legal.terms.title'),
  description: () => t('legal.terms.description')
});
</script>

<template>
  <LegalArticle
    :title="$t('legal.terms.title')"
    updated="2026-12-07"
    :content="{
      en: { body: TermsEn, sections: termsEnSections },
      es: { body: TermsEs, sections: termsEsSections }
    }"
  />
</template>
