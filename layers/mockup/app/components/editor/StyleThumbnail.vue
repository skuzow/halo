<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core';
import type { Style } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import { defaultLook } from '#layers/mockup/shared/domain/look';
import { paintStyleThumbnail } from '#layers/mockup/app/utils/paintMockup';

const { accent, shot, backdropStyle } = defineProps<{
  accent: number;
  shot: Shot;
  backdropStyle: Style;
}>();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const shown = shallowRef({ width: 0, height: 0 });

const measure = () => {
  const rect = canvas.value?.getBoundingClientRect();

  if (rect) shown.value = { width: rect.width, height: rect.height };
};

useResizeObserver(canvas, measure);
onMounted(measure);

watchEffect(() => {
  if (!canvas.value || !shown.value.width) return;

  const scale = window.devicePixelRatio || 1;

  paintStyleThumbnail(canvas.value, {
    look: { ...defaultLook(accent), style: backdropStyle },
    palette: shot.palette,
    shot,
    width: Math.round(shown.value.width * scale),
    height: Math.round(shown.value.height * scale),
    scale
  });
});
</script>

<template>
  <canvas ref="canvas" aria-hidden="true" class="block size-full" />
</template>
