<script lang="ts" setup>
import type { GradientConfig } from 'hazeglow/core';

const { config, paused = false } = defineProps<{
  config: GradientConfig;
  paused?: boolean;
}>();

const emit = defineEmits<{ canAnimate: [canAnimate: boolean] }>();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');

const { supported, drawing, canAnimate } = useHaze(
  canvas,
  () => config,
  () => paused
);

watch(canAnimate, (isAnimatable) => emit('canAnimate', isAnimatable));
</script>

<template>
  <div
    v-if="supported !== false"
    aria-hidden="true"
    class="absolute inset-0 -z-10"
  >
    <canvas
      ref="canvas"
      class="block size-full"
      :class="drawing ? 'opacity-100' : 'opacity-0'"
    />
  </div>
</template>
