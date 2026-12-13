<script lang="ts" setup>
definePageMeta({ layout: 'editor', middleware: 'editor-source' });

const {
  name,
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

const accent = computed(() =>
  look.value ? shot.value?.palette[look.value.accent] : undefined
);
</script>

<template>
  <EditorAccentTint :accent="accent" class="flex min-h-0 flex-1 flex-col">
    <EditorHeader
      :name="name"
      :canvas="look?.canvas ?? 'og'"
      :can-undo="canUndo"
      :can-redo="canRedo"
      :look="look"
      :shot="shot"
      @undo="undo"
      @redo="redo"
    />
    <main class="flex min-h-0 flex-1 flex-col lg:flex-row">
      <EditorStage
        :name="name"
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
