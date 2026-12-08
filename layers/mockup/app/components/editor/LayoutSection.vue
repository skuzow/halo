<script setup lang="ts">
import type {
  Look,
  LookChange,
  ShadowName
} from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';

const { look } = defineProps<{ look: Look; shot: Shot }>();

const emit = defineEmits<{ change: LookChange }>();

const { t } = useI18n();

const MAX_PADDING = 20;

const SHADOWS: ShadowName[] = ['none', 'soft', 'medium'];

const chooseShadow = (value: unknown) => {
  const shadow = SHADOWS.find((name) => name === value);

  if (shadow) emit('change', 'shadow', shadow);
};

const changePadding = (value: number[] | undefined) => {
  const [padding] = value ?? [];

  if (padding !== undefined) emit('change', 'padding', padding);
};
</script>

<template>
  <EditorInspectorSection :title="t('editor.section.layout')">
    <UiSlider
      :model-value="[look.padding]"
      :min="0"
      :max="MAX_PADDING"
      :step="1"
      :label="t('editor.layout.padding')"
      :display="t('editor.layout.percent', { value: look.padding })"
      @update:model-value="changePadding"
    />
    <UiToggleGroup
      type="single"
      :aria-label="t('editor.layout.shadow')"
      :model-value="look.shadow"
      class="w-full"
      @update:model-value="chooseShadow"
    >
      <UiToggleGroupItem
        v-for="shadow in SHADOWS"
        :key="shadow"
        :value="shadow"
      >
        {{ t(`editor.layout.shadows.${shadow}`) }}
      </UiToggleGroupItem>
    </UiToggleGroup>
  </EditorInspectorSection>
</template>
