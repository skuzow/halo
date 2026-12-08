<script setup lang="ts">
import { Image, Upload } from '@lucide/vue';
import type { ReplaceRefusal } from '#layers/mockup/app/composables/useMockupEditor';
import { SCREENSHOT_TYPES } from '#layers/mockup/shared/domain/screenshot';

const { name, refusal = undefined } = defineProps<{
  name: string;
  refusal?: ReplaceRefusal;
}>();

const emit = defineEmits<{ replace: [file: File] }>();

const { t } = useI18n();

const picker = useTemplateRef<HTMLInputElement>('picker');

const pick = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (file) emit('replace', file);

  input.value = '';
};
</script>

<template>
  <div class="flex max-w-full flex-col items-center gap-2">
    <div
      role="toolbar"
      :aria-label="t('editor.shot.toolbar')"
      class="bg-card sheen-panel shadow-panel inline-flex max-w-full flex-wrap items-center gap-1 rounded-md p-1"
    >
      <span
        class="text-muted-foreground inline-flex min-w-0 items-center gap-2 px-2.5 font-mono text-[13px]/5"
      >
        <Image class="size-3.5 flex-none" />
        <span class="truncate">{{ name }}</span>
      </span>
      <UiSeparator orientation="vertical" />
      <UiButton variant="ghost" size="sm" @click="picker?.click()">
        <Upload />
        {{ t('editor.shot.replace') }}
      </UiButton>
      <input
        ref="picker"
        type="file"
        :accept="SCREENSHOT_TYPES.join(',')"
        :aria-label="t('editor.shot.replace')"
        hidden
        tabindex="-1"
        @change="pick"
      />
    </div>
    <output aria-live="polite" class="text-destructive text-center text-sm/5">{{
      refusal ? t(`create.${refusal}`) : ''
    }}</output>
  </div>
</template>
