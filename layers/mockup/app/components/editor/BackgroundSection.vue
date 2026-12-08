<script setup lang="ts">
import type { Look, LookChange } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';

defineProps<{ look: Look; shot: Shot }>();

defineEmits<{ change: LookChange }>();

const { t } = useI18n();
</script>

<template>
  <EditorInspectorSection :title="t('editor.section.background')" />
</template>
