<script setup lang="ts">
const { title } = defineProps<{ title: string }>();

const id = useId();
</script>

<template>
  <section
    :aria-labelledby="id"
    class="border-border grid gap-3 border-t py-5 *:min-w-0 not-has-[>:nth-child(2)]:hidden first:border-t-0 first:pt-0 last:pb-0"
  >
    <h2
      :id="id"
      class="text-muted-foreground m-0 font-sans text-[11px]/4 font-semibold tracking-[.06em] uppercase"
    >
      {{ title }}
    </h2>
    <slot />
  </section>
</template>
