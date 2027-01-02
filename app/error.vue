<script lang="ts" setup>
import type { NuxtError } from '#app';

const { error } = defineProps<{ error: NuxtError }>();

const variant = computed(() => (error.status === 404 ? 'notFound' : 'generic'));

const { t } = useI18n();

usePageHead({
  title: () => t(`error.${variant.value}.title`),
  description: () => t(`error.${variant.value}.description`),
  hasAddress: false
});
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout name="default" :fill="variant === 'generic'">
    <NotFound v-if="variant === 'notFound'" />
    <GenericError v-else :status="error.status" />
  </NuxtLayout>
</template>
