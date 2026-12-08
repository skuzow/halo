<script setup lang="ts">
import type { Look, LookChange } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';

const { look, shot } = defineProps<{ look: Look; shot: Shot }>();

const emit = defineEmits<{ change: LookChange }>();

const { t } = useI18n();

const forward = (...change: LookChange) => emit('change', ...change);
</script>

<template>
  <EditorInspectorSection :title="t('editor.section.background')">
    <EditorStylePicker :look="look" :shot="shot" @change="forward" />
    <EditorSwatchRow
      :palette="shot.palette"
      :accent="look.accent"
      @pick="(accent) => forward('accent', accent)"
    />
  </EditorInspectorSection>
</template>
