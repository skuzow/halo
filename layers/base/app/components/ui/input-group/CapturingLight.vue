<script setup lang="ts">
const STEPS = 24;

const fadingDashes = Array.from({ length: STEPS }, (_, step) => {
  const layersLeft = STEPS - step;

  return { '--share': layersLeft / STEPS, opacity: 1 / layersLeft };
});
</script>

<template>
  <svg
    data-slot="capturing-light"
    aria-hidden="true"
    focusable="false"
    class="stroke-primary-ink pointer-events-none absolute inset-0 size-full overflow-visible fill-none stroke-(length:--capturing-width) [--light-radius:var(--radius-md)] group-data-[size=lg]/input-group:[--light-radius:var(--radius-lg)]"
  >
    <rect
      v-for="(dash, index) in fadingDashes"
      :key="index"
      pathLength="100"
      class="capturing-outline capturing-dash motion-reduce:hidden"
      :style="dash"
    />
    <rect class="capturing-outline capturing-pulse not-motion-reduce:hidden" />
  </svg>
</template>
