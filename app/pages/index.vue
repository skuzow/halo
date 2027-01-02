<script lang="ts" setup>
import { Pause, Play } from '@lucide/vue';
import { LANDING_HAZE } from '~/landing-haze';

definePageMeta({ layout: 'landing' });

const { t } = useI18n();

usePageHead({
  title: () => t('create.title'),
  description: () => t('create.lede'),
  siteNameFirst: true
});

const hazeCanAnimate = ref(false);
const hazePaused = ref(false);
</script>

<template>
  <div
    class="bg-background relative isolate flex min-h-[min(100vh,960px)] flex-[1_0_auto] flex-col overflow-hidden"
  >
    <HeroHaze
      :config="LANDING_HAZE"
      :paused="hazePaused"
      @can-animate="hazeCanAnimate = $event"
    />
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
    <UiButton
      v-if="hazeCanAnimate"
      variant="ghost"
      size="icon-sm"
      class="absolute right-4 bottom-4"
      :aria-label="
        hazePaused ? $t('create.playBackground') : $t('create.pauseBackground')
      "
      @click="hazePaused = !hazePaused"
    >
      <Play v-if="hazePaused" />
      <Pause v-else />
    </UiButton>
  </div>
</template>
