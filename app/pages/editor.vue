<script lang="ts" setup>
definePageMeta({ layout: 'editor', middleware: 'editor-source' });

const { name, shot, look, change } = useMockupEditor();
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <EditorHeader :name="name" :canvas="look?.canvas ?? 'og'" />
    <main class="flex min-h-0 flex-1 flex-col lg:flex-row">
      <EditorStage :name="name" :look="look" :shot="shot" />
      <EditorInspector
        v-if="look && shot"
        :look="look"
        :shot="shot"
        @change="change"
      />
    </main>
  </div>
</template>
