<script setup lang="ts">
import type { Look, LookChange } from '#layers/mockup/shared/domain/look';
import type { Shot } from '#layers/mockup/app/utils/readShot';

const { look, shot } = defineProps<{ look: Look; shot: Shot }>();

const emit = defineEmits<{ change: LookChange }>();

const { t } = useI18n();

const forward = (...change: LookChange) => emit('change', ...change);
</script>

<template>
  <aside
    :aria-label="t('editor.inspector')"
    class="bg-card text-card-foreground flex min-w-0 flex-none flex-col shadow-[inset_0_1px_0_var(--border)] lg:flex-[0_0_360px] lg:overflow-hidden lg:shadow-[inset_1px_0_0_var(--border)]"
  >
    <div
      class="min-w-0 p-5 lg:min-h-0 lg:flex-auto lg:overflow-y-auto lg:overscroll-contain"
    >
      <EditorCanvasSection :look="look" :shot="shot" @change="forward" />
      <EditorBackgroundSection :look="look" :shot="shot" @change="forward" />
      <EditorFrameSection :look="look" :shot="shot" @change="forward" />
      <EditorLayoutSection :look="look" :shot="shot" @change="forward" />
    </div>
  </aside>
</template>
