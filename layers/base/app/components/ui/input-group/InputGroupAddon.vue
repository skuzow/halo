<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { InputGroupAddonVariants } from '.';
import { cn } from 'cn';
import { inputGroupAddonVariants } from '.';

const props = withDefaults(
  defineProps<{
    align?: InputGroupAddonVariants['align'];
    class?: HTMLAttributes['class'];
  }>(),
  {
    align: 'inline-start',
    class: undefined
  }
);

const focusControl = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null;

  if (target?.closest('button')) {
    return;
  }

  (event.currentTarget as HTMLElement | null)?.parentElement
    ?.querySelector<HTMLElement>('[data-slot=input-group-control]')
    ?.focus();
};
</script>

<template>
  <div
    data-slot="input-group-addon"
    :data-align="props.align"
    :class="cn(inputGroupAddonVariants({ align: props.align }), props.class)"
    @click="focusControl"
  >
    <slot />
  </div>
</template>
