<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { InputGroupVariants } from '.';
import { cn } from 'cn';
import { inputGroupVariants } from '.';
import CapturingLight from './CapturingLight.vue';

const props = withDefaults(
  defineProps<{
    size?: InputGroupVariants['size'];
    dragging?: boolean;
    capturing?: boolean;
    class?: HTMLAttributes['class'];
  }>(),
  {
    size: 'default',
    class: undefined
  }
);
</script>

<template>
  <div
    data-slot="input-group"
    role="group"
    :data-size="props.size"
    :data-drag="props.dragging || undefined"
    :data-capturing="props.capturing || undefined"
    :class="cn(inputGroupVariants({ size: props.size }), props.class)"
  >
    <slot />
    <CapturingLight v-if="props.capturing" />
  </div>
</template>
