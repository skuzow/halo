<script setup lang="ts">
import type {
  DropdownMenuRadioItemEmits,
  DropdownMenuRadioItemProps
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { Check } from '@lucide/vue';
import { reactiveOmit } from '@vueuse/core';
import { cn } from 'cn';
import {
  DropdownMenuItemIndicator,
  DropdownMenuRadioItem,
  useForwardPropsEmits
} from 'reka-ui';

const props = defineProps<
  DropdownMenuRadioItemProps & { class?: HTMLAttributes['class'] }
>();

const emits = defineEmits<DropdownMenuRadioItemEmits>();

const delegatedProps = reactiveOmit(props, 'class');

const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
  <DropdownMenuRadioItem
    data-slot="dropdown-menu-radio-item"
    v-bind="forwarded"
    :class="
      cn(
        `data-[disabled]:text-faint data-[highlighted]:bg-accent hover:bg-accent focus:bg-accent focus-visible:outline-ring relative flex h-[34px] cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 font-sans text-sm/5 font-normal outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 data-[disabled]:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5`,
        props.class
      )
    "
  >
    <span class="text-primary-ink inline-flex w-3.5 shrink-0">
      <DropdownMenuItemIndicator>
        <slot name="indicator-icon">
          <Check />
        </slot>
      </DropdownMenuItemIndicator>
    </span>
    <slot />
  </DropdownMenuRadioItem>
</template>
