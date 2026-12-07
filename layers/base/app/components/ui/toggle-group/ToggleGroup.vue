<script setup lang="ts">
import type { ToggleGroupRootEmits, ToggleGroupRootProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import type { ToggleVariants } from '#layers/base/app/components/ui/toggle';
import { reactiveOmit } from '@vueuse/core';
import { cn } from 'cn';
import { ToggleGroupRoot, useForwardPropsEmits } from 'reka-ui';
import { provide } from 'vue';

const props = defineProps<
  ToggleGroupRootProps & {
    class?: HTMLAttributes['class'];
    variant?: ToggleVariants['variant'];
    size?: ToggleVariants['size'];
  }
>();

const emits = defineEmits<ToggleGroupRootEmits>();

provide('toggleGroup', {
  get variant() {
    return props.variant;
  },
  get size() {
    return props.size;
  }
});

const delegatedProps = reactiveOmit(props, 'class', 'size', 'variant');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
  <ToggleGroupRoot
    v-slot="slotProps"
    data-slot="toggle-group"
    :data-size="size"
    :data-variant="variant"
    v-bind="forwarded"
    :class="
      cn(
        'bg-secondary shadow-well inline-grid w-fit auto-cols-fr grid-flow-col gap-0.5 rounded-md p-[3px] data-[size=sm]:rounded-sm data-[size=sm]:p-0.5',
        props.class
      )
    "
  >
    <slot v-bind="slotProps" />
  </ToggleGroupRoot>
</template>
