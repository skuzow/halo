<script lang="ts" setup>
import type { NuxtError } from '#app';
import { House } from '@lucide/vue';

const { error } = defineProps<{ error: NuxtError }>();

const variant = computed(() => (error.status === 404 ? 'notFound' : 'generic'));

const { t } = useI18n();

useSeoMeta({
  title: () => t(`error.${variant.value}.title`),
  description: () => t(`error.${variant.value}.description`)
});
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout name="default">
    <GenericError v-if="variant === 'generic'" :status="error.status" />
    <section
      v-else
      class="site-container flex flex-col items-center gap-6 py-24 text-center"
    >
      <p class="text-faint font-mono text-xs/4 font-medium tracking-[.06em]">
        {{ error.status }}
      </p>
      <div class="flex flex-col items-center gap-3">
        <h1 class="text-page-title text-foreground">
          {{ $t(`error.${variant}.title`) }}
        </h1>
        <p class="text-muted-foreground max-w-md text-[17px]/[26px]">
          {{ $t(`error.${variant}.description`) }}
        </p>
      </div>
      <UiButton as-child size="lg">
        <NuxtLinkLocale to="/">
          <House />
          {{ $t('error.home') }}
        </NuxtLinkLocale>
      </UiButton>
    </section>
  </NuxtLayout>
</template>
