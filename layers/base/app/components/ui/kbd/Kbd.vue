<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from 'cn';

const props = defineProps<{
  class?: HTMLAttributes['class'];
}>();
</script>

<template>
  <kbd
    data-slot="kbd"
    :class="
      cn(
        'bg-secondary text-muted-foreground shadow-raised sheen pointer-events-none inline-flex h-5 min-w-5 items-center justify-center gap-1 rounded-[6px] px-1.5 align-[1px] font-mono text-[11px]/none font-medium select-none [&_svg:not([class*=size-])]:size-3',
        props.class
      )
    "
  >
    <slot />
  </kbd>
</template>
