<script setup lang="ts">
import type {
  CanvasName,
  Look,
  LookChange
} from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import { CANVAS_SIZES } from '#layers/mockup/shared/domain/look';

const { look } = defineProps<{ look: Look; shot: Shot }>();

const emit = defineEmits<{ change: LookChange }>();

const { t } = useI18n();

const CHOICES: { value: CanvasName; label: string }[] = [
  { value: 'og', label: 'OG' },
  { value: '16:9', label: '16:9' },
  { value: '1:1', label: '1:1' },
  { value: '4:5', label: '4:5' }
];

const size = computed(() => CANVAS_SIZES[look.canvas]);

const choose = (value: unknown) => {
  const choice = CHOICES.find((canvas) => canvas.value === value);

  if (choice) emit('change', 'canvas', choice.value);
};
</script>

<template>
  <EditorInspectorSection :title="t('editor.section.canvas')">
    <UiToggleGroup
      type="single"
      :aria-label="t('editor.canvas.size')"
      :model-value="look.canvas"
      class="w-full"
      @update:model-value="choose"
    >
      <UiToggleGroupItem
        v-for="choice in CHOICES"
        :key="choice.value"
        :value="choice.value"
      >
        {{ choice.label }}
      </UiToggleGroupItem>
    </UiToggleGroup>
    <p class="text-muted-foreground m-0 text-[13px]/5">
      {{
        t('editor.canvas.help', {
          name: t(`editor.canvas.${look.canvas}`),
          width: size.width,
          height: size.height
        })
      }}
    </p>
  </EditorInspectorSection>
</template>
