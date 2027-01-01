<script setup lang="ts">
const props = defineProps<{ wait: number }>();
</script>

<template>
  <svg
    viewBox="0 0 16 16"
    aria-hidden="true"
    focusable="false"
    data-slot="busy-ring"
    class="-rotate-90 fill-none stroke-2"
    :style="{ '--ring-length': `${props.wait}ms` }"
  >
    <circle cx="8" cy="8" r="6" class="stroke-border" />
    <circle
      cx="8"
      cy="8"
      r="6"
      pathLength="100"
      class="emptying-ring stroke-foreground motion-reduce:[animation-timing-function:steps(5,end)]"
    />
  </svg>
</template>
