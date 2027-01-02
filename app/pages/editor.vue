<script lang="ts" setup>
import { DEFAULT_CANVAS } from '#layers/mockup/shared/domain/look';

definePageMeta({ layout: 'editor', middleware: 'editor-source' });

const { t } = useI18n();

usePageHead({
  title: () => t('editor.title'),
  description: () => t('create.lede')
});

const {
  namedSource,
  shot,
  look,
  change,
  undo,
  redo,
  canUndo,
  canRedo,
  replace,
  replaceRefusal
} = useMockupEditor();

const exportSource = computed(() => ({
  ...namedSource.value,
  look: look.value,
  shot: shot.value
}));

const accent = computed(() =>
  look.value ? shot.value?.palette[look.value.accent] : undefined
);
</script>

<template>
  <EditorAccentTint :accent="accent" class="flex min-h-0 flex-1 flex-col">
    <EditorHeader
      :export-source="exportSource"
      :canvas="look?.canvas ?? DEFAULT_CANVAS"
      :can-undo="canUndo"
      :can-redo="canRedo"
      @undo="undo"
      @redo="redo"
    />
    <main class="flex min-h-0 flex-1 flex-col lg:flex-row">
      <EditorStage
        :name="namedSource.name"
        :look="look"
        :shot="shot"
        :refusal="replaceRefusal"
        @replace="replace"
      />
      <EditorInspector
        v-if="look && shot"
        :look="look"
        :shot="shot"
        @change="change"
      />
    </main>
  </EditorAccentTint>
</template>
