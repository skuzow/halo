<script lang="ts" setup>
const { size = 28 } = defineProps<{ size?: number }>();
</script>

<template>
  <NuxtLinkLocale
    to="/"
    class="text-foreground focus-visible:outline-ring inline-flex items-center gap-2.5 rounded-lg no-underline outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
  >
    <svg
      :width="size"
      :height="size"
      viewBox="0 0 28 28"
      aria-hidden="true"
      class="shrink-0"
    >
      <rect width="28" height="28" rx="8" class="fill-brand" />
      <rect
        x="6"
        y="8"
        width="16"
        height="12"
        rx="2.5"
        class="fill-brand-foreground"
      />
      <circle cx="9" cy="10.6" r="1" class="fill-brand" />
      <circle cx="12" cy="10.6" r="1" class="fill-brand" />
    </svg>
    <span
      class="font-heading leading-none font-bold tracking-[-0.02em]"
      :style="{ fontSize: `${Math.round(size * 0.72)}px` }"
    >
      Halo
    </span>
  </NuxtLinkLocale>
</template>
