<script setup lang="ts">
import { ToggleGroupItem, ToggleGroupRoot } from 'reka-ui';
import type {
  Look,
  LookChange,
  Style
} from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';

const { look, shot } = defineProps<{ look: Look; shot: Shot }>();

const emit = defineEmits<{ change: LookChange }>();

const { t } = useI18n();

const STYLES: Style[] = ['glow', 'mesh', 'blur', 'solid', 'none'];

const choose = (value: unknown) => {
  const style = STYLES.find((name) => name === value);

  if (style) emit('change', 'style', style);
};
</script>

<template>
  <ToggleGroupRoot
    type="single"
    :aria-label="t('editor.style.label')"
    :model-value="look.style"
    class="grid grid-cols-5 gap-2"
    @update:model-value="choose"
  >
    <ToggleGroupItem
      v-for="style in STYLES"
      :key="style"
      :value="style"
      class="group text-muted-foreground hover:text-foreground data-[state=on]:text-foreground focus-visible:outline-ring grid min-w-0 cursor-pointer grid-cols-1 gap-1.5 rounded-sm border-0 bg-transparent p-0 text-center font-sans text-xs/4 font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <span
        class="relative block h-12 overflow-hidden rounded-sm transition-shadow duration-150 ease-[cubic-bezier(.2,0,0,1)] group-data-[state=on]:shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--primary-ink)] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_var(--border)] after:content-[''] motion-reduce:transition-none"
        :class="{
          'bg-[repeating-conic-gradient(var(--checker-a)_0_25%,var(--checker-b)_0_50%)] bg-size-[12px_12px]':
            style === 'none'
        }"
      >
        <EditorStyleThumbnail
          :accent="look.accent"
          :shot="shot"
          :backdrop-style="style"
        />
      </span>
      {{ t(`editor.style.${style}`) }}
    </ToggleGroupItem>
  </ToggleGroupRoot>
</template>
