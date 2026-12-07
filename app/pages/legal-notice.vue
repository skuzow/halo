<script lang="ts" setup>
import * as en from '~/legal/legal-notice.en.md';
import * as es from '~/legal/legal-notice.es.md';

definePageMeta({ i18n: { paths: { es: '/aviso-legal' } } });
</script>

<template>
  <LegalArticle
    document-key="legalNotice"
    updated="2026-12-07"
    :versions="{ en, es }"
  />
</template>
