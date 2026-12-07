<script lang="ts" setup>
import * as en from '~/legal/privacy.en.md';
import * as es from '~/legal/privacy.es.md';

definePageMeta({ i18n: { paths: { es: '/privacidad' } } });
</script>

<template>
  <LegalArticle
    document-key="privacy"
    updated="2026-12-07"
    :versions="{ en, es }"
  />
</template>
