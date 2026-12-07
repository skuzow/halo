<script lang="ts" setup>
import PrivacyEn, {
  sections as privacyEnSections
} from '~/legal/privacy.en.md';
import PrivacyEs, {
  sections as privacyEsSections
} from '~/legal/privacy.es.md';

definePageMeta({ i18n: { paths: { es: '/privacidad' } } });

const { t } = useI18n();

useSeoMeta({
  title: () => t('legal.privacy.title'),
  description: () => t('legal.privacy.description')
});
</script>

<template>
  <LegalArticle
    :title="$t('legal.privacy.title')"
    updated="2026-12-07"
    :content="{
      en: { body: PrivacyEn, sections: privacyEnSections },
      es: { body: PrivacyEs, sections: privacyEsSections }
    }"
  />
</template>
