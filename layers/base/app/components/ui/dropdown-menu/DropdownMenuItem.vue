<script setup lang="ts">
import type { DropdownMenuItemProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { cn } from 'cn';
import { DropdownMenuItem, useForwardProps } from 'reka-ui';

const props = withDefaults(
  defineProps<
    DropdownMenuItemProps & {
      class?: HTMLAttributes['class'];
      inset?: boolean;
      variant?: 'default' | 'destructive';
    }
  >(),
  {
    variant: 'default',
    class: undefined
  }
);

const delegatedProps = reactiveOmit(props, 'inset', 'variant', 'class');

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
  <DropdownMenuItem
    data-slot="dropdown-menu-item"
    :data-inset="inset ? '' : undefined"
    :data-variant="variant"
    v-bind="forwardedProps"
    :class="
      cn(
        `data-[disabled]:text-faint data-[highlighted]:bg-accent hover:bg-accent focus:bg-accent focus-visible:outline-ring data-[variant=destructive]:text-destructive relative flex h-[34px] cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 font-sans text-sm/5 font-normal outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 data-[disabled]:pointer-events-none data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5`,
        props.class
      )
    "
  >
    <slot />
  </DropdownMenuItem>
</template>
