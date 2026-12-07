<script lang="ts" setup>
import { Link } from '@lucide/vue';

const { id, number } = defineProps<{ id: string; number: string }>();
</script>

<template>
  <h2
    :id="id"
    class="group font-heading text-foreground relative mt-14 mb-4 scroll-mt-8 text-[26px]/8 font-[650] tracking-[-0.02em]"
  >
    <span
      aria-hidden="true"
      class="text-faint mr-3 inline-block min-w-[2ch] font-mono text-[13px]/8 font-medium tabular-nums min-[1100px]:absolute min-[1100px]:top-0 min-[1100px]:right-full min-[1100px]:mr-4 min-[1100px]:text-right"
    >
      {{ number }}
    </span>
    <slot />
    <a
      :href="`#${id}`"
      :aria-label="$t('legal.anchor')"
      class="text-faint hover:text-foreground focus-visible:outline-ring ml-2 inline-flex rounded-[6px] p-1 align-middle opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none [@media(hover:none)]:hidden"
    >
      <Link class="size-3.5" aria-hidden="true" />
    </a>
  </h2>
</template>
