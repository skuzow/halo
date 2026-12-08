<script lang="ts" setup>
const { config, paused = false } = defineProps<{
  config: unknown;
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
  <canvas
    v-if="supported !== false"
    ref="canvas"
    aria-hidden="true"
    class="absolute inset-0 -z-10 block size-full"
    :class="drawing ? 'opacity-100' : 'opacity-0'"
  />
</template>
