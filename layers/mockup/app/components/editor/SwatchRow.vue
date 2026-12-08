<script setup lang="ts">
import type { Palette } from '#layers/mockup/shared/domain/palette';

const { palette, accent } = defineProps<{ palette: Palette; accent: number }>();

const emit = defineEmits<{ pick: [accent: number] }>();

const { t } = useI18n();
</script>

<template>
  <div class="grid gap-3">
    <span
      aria-hidden="true"
      class="text-foreground font-sans text-[13px]/4 font-medium select-none"
    >
      {{ t('editor.accent.colours') }}
    </span>
    <div
      role="group"
      :aria-label="t('editor.accent.colours')"
      class="flex items-center gap-2"
    >
      <button
        v-for="(swatch, index) in palette"
        :key="index"
        type="button"
        :aria-label="swatch.toUpperCase()"
        :aria-pressed="index === accent"
        :style="{ backgroundColor: swatch }"
        class="focus-visible:outline-ring size-10 flex-none cursor-pointer rounded-sm border-0 p-0 shadow-[inset_0_1px_0_#ffffff26,inset_0_0_0_1px_#0000004d,0_0_0_1px_var(--border)] transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-94 aria-pressed:shadow-[inset_0_1px_0_#ffffff26,0_0_0_2px_var(--card),0_0_0_4px_var(--primary-ink)] motion-reduce:transition-none"
        @click="emit('pick', index)"
      />
    </div>
  </div>
</template>
