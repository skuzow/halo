<script lang="ts" setup>
const { config, paused = false } = defineProps<{
  config: unknown;
  paused?: boolean;
}>();

const emit = defineEmits<{ support: [supported: boolean] }>();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');

const { supported, drawing } = useHaze(
  canvas,
  () => config,
  () => paused
);

watch(supported, (isSupported) => {
  if (isSupported !== undefined) emit('support', isSupported);
});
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
