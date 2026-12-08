<script setup lang="ts">
import type { SeparatorProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { cn } from 'cn';
import { Separator } from 'reka-ui';

const props = withDefaults(
  defineProps<SeparatorProps & { class?: HTMLAttributes['class'] }>(),
  {
    orientation: 'horizontal',
    decorative: true,
    class: undefined
  }
);

const delegatedProps = reactiveOmit(props, 'class');
</script>

<template>
  <Separator
    data-slot="separator"
    v-bind="delegatedProps"
    :class="
      cn(
        'bg-border m-0 block h-px w-full flex-none border-0 data-[orientation=vertical]:inline-block data-[orientation=vertical]:h-5 data-[orientation=vertical]:w-px',
        props.class
      )
    "
  />
</template>
