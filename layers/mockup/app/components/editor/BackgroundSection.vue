<script setup lang="ts">
import type { Look, LookChange } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';

const { look, shot } = defineProps<{ look: Look; shot: Shot }>();

const emit = defineEmits<{ change: LookChange }>();

const { t } = useI18n();
</script>

<template>
  <EditorInspectorSection :title="t('editor.section.background')">
    <EditorSwatchRow
      :palette="shot.palette"
      :accent="look.accent"
      @pick="(accent) => emit('change', 'accent', accent)"
    />
  </EditorInspectorSection>
</template>
