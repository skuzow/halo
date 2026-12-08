<script setup lang="ts">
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
const pixels = useDevicePixelSize(canvas);

watchEffect(() => {
  if (!canvas.value || !pixels.value.width) return;

  paintStyleThumbnail(canvas.value, {
    look: { ...defaultLook(accent), style: backdropStyle },
    shot,
    ...pixels.value
  });
});
</script>

<template>
  <canvas ref="canvas" aria-hidden="true" class="block size-full" />
</template>
