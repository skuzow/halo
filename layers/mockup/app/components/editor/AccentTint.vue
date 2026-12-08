<script setup lang="ts">
import { accentTint } from '#layers/mockup/shared/domain/accentTint';

const { accent } = defineProps<{ accent: string | undefined }>();

const colorMode = useColorMode();

const variables = computed(() => {
  if (!accent) return {};

  const theme = colorMode.value === 'light' ? 'light' : 'dark';
  const tint = accentTint(accent, theme);

  if (!tint) return {};

  return {
    '--primary': tint.fill,
    '--primary-hi': tint.highlight,
    '--primary-lo': tint.lowlight,
    '--primary-foreground': tint.foreground,
    '--primary-ink': tint.ink,
    '--primary-soft': tint.soft,
    '--ring': tint.ink
  };
});
</script>

<template>
  <div :style="variables">
    <slot />
  </div>
</template>
