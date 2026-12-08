<script lang="ts" setup>
definePageMeta({ layout: 'editor', middleware: 'editor-source' });

const { name, shot, look } = useMockupEditor();
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <EditorHeader :name="name" :canvas="look?.canvas ?? 'og'" />
    <main class="flex min-h-0 flex-1 flex-col lg:flex-row">
      <EditorStage :name="name" :look="look" :shot="shot" />
    </main>
  </div>
</template>
