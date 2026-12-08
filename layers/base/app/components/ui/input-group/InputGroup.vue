<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { InputGroupVariants } from '.';
import { cn } from 'cn';
import { inputGroupVariants } from '.';

const props = withDefaults(
  defineProps<{
    size?: InputGroupVariants['size'];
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
    :class="cn(inputGroupVariants({ size: props.size }), props.class)"
  >
    <slot />
  </div>
</template>
