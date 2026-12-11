<script lang="ts" setup>
const { status = undefined } = defineProps<{ status?: number }>();
</script>

<template>
  <section
    class="flex flex-1 flex-col items-center justify-center gap-7 px-6 pt-24 pb-28 text-center max-sm:px-4 max-sm:pt-18 max-sm:pb-22"
  >
    <p
      class="text-muted-foreground -mb-2 font-mono text-[13px]/5 font-medium tracking-[.08em] uppercase tabular-nums"
    >
      {{ status }}
    </p>
    <h1 class="text-hero text-foreground max-w-[720px]">
      {{ $t('error.generic.title') }}
    </h1>
    <p
      class="text-muted-foreground -mt-2 max-w-[480px] text-[17px]/[26px] text-pretty"
    >
      {{ $t('error.generic.description') }}
    </p>
    <UiButton as-child size="lg">
      <NuxtLinkLocale to="/">
        {{ $t('error.home') }}
      </NuxtLinkLocale>
    </UiButton>
  </section>
</template>
