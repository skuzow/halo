<script lang="ts" setup>
const { config } = defineProps<{ config: unknown }>();

const emit = defineEmits<{ unsupported: [] }>();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');

const { supported, drawing } = useHaze(canvas, () => config);

watch(supported, (isSupported) => {
  if (isSupported === false) emit('unsupported');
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
