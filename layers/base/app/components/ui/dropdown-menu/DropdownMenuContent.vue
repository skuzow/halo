<script setup lang="ts">
import type {
  DropdownMenuContentEmits,
  DropdownMenuContentProps
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { cn } from 'cn';
import {
  DropdownMenuContent,
  DropdownMenuPortal,
  useForwardPropsEmits
} from 'reka-ui';

defineOptions({
  inheritAttrs: false
});

const props = withDefaults(
  defineProps<DropdownMenuContentProps & { class?: HTMLAttributes['class'] }>(),
  {
    sideOffset: 8,
    class: undefined
  }
);
const emits = defineEmits<DropdownMenuContentEmits>();

const delegatedProps = reactiveOmit(props, 'class');

const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
  <DropdownMenuPortal>
    <DropdownMenuContent
      data-slot="dropdown-menu-content"
      v-bind="{ ...$attrs, ...forwarded }"
      :class="
        cn(
          'bg-popover text-popover-foreground shadow-panel sheen-panel data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 z-30 box-border grid max-h-(--reka-dropdown-menu-content-available-height) min-w-[232px] origin-(--reka-dropdown-menu-content-transform-origin) gap-0.5 overflow-x-hidden overflow-y-auto rounded-md p-1.5 motion-reduce:animate-none',
          props.class
        )
      "
    >
      <slot />
    </DropdownMenuContent>
  </DropdownMenuPortal>
</template>
