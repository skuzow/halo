<script lang="ts" setup>
const { errorPage = false } = defineProps<{ errorPage?: boolean }>();

const route = useRoute();
const localePath = useLocalePath();

const isHome = computed(() => !errorPage && route.path === localePath('/'));
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <SiteHeader :bordered="!isHome" />
    <main class="flex-[1_0_auto]">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>
