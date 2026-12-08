<script lang="ts" setup>
import { LANDING_HAZE } from '~/landing-haze';

definePageMeta({ layout: 'landing' });
</script>

<template>
  <div
    class="bg-background relative isolate flex min-h-[min(100vh,960px)] flex-[1_0_auto] flex-col overflow-hidden"
  >
    <HeroHaze :config="LANDING_HAZE" />
    <div
      aria-hidden="true"
      class="hero-scrim pointer-events-none absolute inset-0 -z-1"
    />
    <SiteHeader />
    <main class="flex flex-[1_0_auto] flex-col justify-center pb-16">
      <section
        class="site-container flex flex-col items-center gap-5 pt-12 pb-10 text-center"
      >
        <h1 class="text-hero text-foreground max-w-[820px]">
          {{ $t('create.headline') }}
        </h1>
        <p class="text-prose max-w-[560px] text-[17px]/[26px]">
          {{ $t('create.lede') }}
        </p>
      </section>
      <CreateForm />
    </main>
  </div>
</template>
