<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from 'cn';

const props = defineProps<{
  class?: HTMLAttributes['class'];
}>();

const modelValue = defineModel<string>({ default: '' });
</script>

<template>
  <input
    v-model="modelValue"
    data-slot="input-group-control"
    :class="
      cn(
        'text-foreground placeholder:text-faint h-full min-w-0 flex-1 border-0 bg-transparent px-1.5 font-sans text-sm/5 outline-0 group-data-[size=lg]/input-group:px-2 group-data-[size=lg]/input-group:text-base',
        props.class
      )
    "
  />
</template>
