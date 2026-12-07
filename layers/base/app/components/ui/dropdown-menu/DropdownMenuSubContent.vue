<script setup lang="ts">
import type {
  DropdownMenuSubContentEmits,
  DropdownMenuSubContentProps
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { cn } from 'cn';
import { DropdownMenuSubContent, useForwardPropsEmits } from 'reka-ui';

const props = defineProps<
  DropdownMenuSubContentProps & { class?: HTMLAttributes['class'] }
>();
const emits = defineEmits<DropdownMenuSubContentEmits>();

const delegatedProps = reactiveOmit(props, 'class');

const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
  <DropdownMenuSubContent
    data-slot="dropdown-menu-sub-content"
    v-bind="forwarded"
    :class="
      cn(
        'bg-popover text-popover-foreground shadow-panel sheen-panel data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 z-30 box-border grid max-w-(--reka-dropdown-menu-content-available-width) min-w-[232px] origin-(--reka-dropdown-menu-content-transform-origin) gap-0.5 overflow-hidden rounded-md p-1.5 motion-reduce:animate-none',
        props.class
      )
    "
  >
    <slot />
  </DropdownMenuSubContent>
</template>
