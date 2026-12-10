<script setup lang="ts">
import type { SliderRootEmits, SliderRootProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { cn } from 'cn';
import {
  SliderRange,
  SliderRoot,
  SliderThumb,
  SliderTrack,
  useForwardPropsEmits
} from 'reka-ui';

const props = defineProps<
  SliderRootProps & {
    class?: HTMLAttributes['class'];
    label: string;
    display: string;
  }
>();
const emits = defineEmits<SliderRootEmits>();

const delegatedProps = reactiveOmit(props, 'class', 'label', 'display');

const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
  <SliderRoot
    v-slot="{ modelValue }"
    data-slot="slider"
    :class="
      cn(
        'group/slider bg-secondary shadow-well focus-within:outline-ring relative isolate flex h-10 w-full cursor-ew-resize touch-none items-center justify-between gap-3 overflow-hidden rounded-sm px-3 select-none focus-within:outline-2 focus-within:outline-offset-2 data-disabled:opacity-50',
        props.class
      )
    "
    v-bind="forwarded"
  >
    <SliderTrack data-slot="slider-track" class="absolute inset-0 -z-10">
      <SliderRange
        data-slot="slider-range"
        class="bg-foreground/13 group-hover/slider:bg-foreground/17 absolute inset-y-0 transition-colors duration-150 ease-[cubic-bezier(.2,0,0,1)] motion-reduce:transition-none"
      />
    </SliderTrack>

    <span
      aria-hidden="true"
      class="text-foreground pointer-events-none font-sans text-[13px]/4"
    >
      {{ label }}
    </span>
    <span
      aria-hidden="true"
      class="text-muted-foreground pointer-events-none font-mono text-xs/4 font-medium tabular-nums"
    >
      {{ display }}
    </span>

    <SliderThumb
      v-for="(_, key) in modelValue"
      :key="key"
      data-slot="slider-thumb"
      :aria-label="label"
      :aria-valuetext="display"
      class="bg-primary-ink relative -z-10 block h-[18px] w-0.5 rounded-[2px] outline-none"
    />
  </SliderRoot>
</template>
