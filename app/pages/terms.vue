<script lang="ts" setup>
import * as en from '~/legal/terms.en.md';
import * as es from '~/legal/terms.es.md';

definePageMeta({ i18n: { paths: { es: '/terminos' } } });
</script>

<template>
  <LegalArticle
    document-key="terms"
    updated="2026-12-07"
    :versions="{ en, es }"
  />
</template>
