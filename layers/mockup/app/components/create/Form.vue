<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue';
import { ArrowRight, Image, Link } from '@lucide/vue';
import { defaultDocument, useEventListener } from '@vueuse/core';
import { isNavigationFailure } from 'vue-router';
import type {
  EditorRefusal,
  HandOffOutcome
} from '#layers/mockup/app/utils/handOffSource';
import type { Source } from '#layers/mockup/shared/domain/source';
import {
  dropHandedOffUpload,
  handOffSource,
  takeEditorRefusal
} from '#layers/mockup/app/utils/handOffSource';
import type { ScreenshotReading } from '#layers/mockup/shared/domain/screenshot';
import type { WebAddressReading } from '#layers/capture/shared/domain/webAddress';
import {
  SCREENSHOT_TYPES,
  readScreenshot
} from '#layers/mockup/shared/domain/screenshot';
import { readWebAddress } from '#layers/capture/shared/domain/webAddress';

type Refusal = Exclude<WebAddressReading | ScreenshotReading, Source>;

type Status =
  | { tone: 'error'; key: `create.${Refusal['kind'] | EditorRefusal}` }
  | { tone: 'info'; key: `create.${Exclude<HandOffOutcome, 'editorOpened'>}` };

const REFUSALS = new Set<string>([
  'empty',
  'invalid',
  'wrongType',
  'tooLarge'
] satisfies Refusal['kind'][]);

const isRefusal = (reading: Source | Refusal): reading is Refusal =>
  REFUSALS.has(reading.kind);

const SAMPLES = ['skuz.link', 'vuejs.org', 'shadcn-vue.com'];

const { t } = useI18n();
const localePath = useLocalePath();

const address = ref('');
const editorRefusal = takeEditorRefusal();
const status = ref<Status | undefined>(
  editorRefusal && { tone: 'error', key: `create.${editorRefusal}` }
);
const field = useTemplateRef<ComponentPublicInstance>('field');
const picker = useTemplateRef<HTMLInputElement>('picker');

watch(address, () => {
  status.value = undefined;
});

const handOff = async (reading: Source | Refusal) => {
  if (isRefusal(reading)) {
    status.value = { tone: 'error', key: `create.${reading.kind}` };
    return;
  }

  const outcome = handOffSource(reading);

  if (outcome === 'editorOpened') {
    status.value = undefined;
    const failure = await navigateTo(localePath('/editor'));
    if (isNavigationFailure(failure) && reading.kind === 'upload')
      dropHandedOffUpload(reading);
    return;
  }

  status.value = { tone: 'info', key: `create.${outcome}` };
};

const generate = async () => {
  await handOff(readWebAddress(address.value));

  if (status.value?.key === 'create.empty') {
    (field.value?.$el as HTMLInputElement | undefined)?.focus();
  }
};

const take = (file: File) => handOff(readScreenshot(file));

const pasteScreenshot = (event: ClipboardEvent) => {
  const file = event.clipboardData?.files[0];

  if (file?.type.startsWith('image/')) {
    event.preventDefault();
    void take(file);
  }
};

const dragDepth = ref(0);

const carriesFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes('Files') ?? false;

const enterDrag = (event: DragEvent) => {
  if (carriesFiles(event)) {
    dragDepth.value += 1;
  }
};

const leaveDrag = (event: DragEvent) => {
  if (carriesFiles(event)) {
    dragDepth.value = Math.max(0, dragDepth.value - 1);
  }
};

const acceptDrag = (event: DragEvent) => {
  if (carriesFiles(event)) {
    event.preventDefault();
  }
};

const dropScreenshot = (event: DragEvent) => {
  const file = event.dataTransfer?.files[0];
  dragDepth.value = 0;

  if (file) {
    event.preventDefault();
    void take(file);
  }
};

useEventListener(defaultDocument, 'paste', pasteScreenshot);
useEventListener(defaultDocument, 'dragenter', enterDrag);
useEventListener(defaultDocument, 'dragleave', leaveDrag);
useEventListener(defaultDocument, 'dragover', acceptDrag);
useEventListener(defaultDocument, 'drop', dropScreenshot);

const APPLE_PLATFORM = /Mac|iPhone|iPad|iPod/;

const pasteShortcut = ref('Ctrl V');

onMounted(() => {
  if (APPLE_PLATFORM.test(navigator.platform || navigator.userAgent)) {
    pasteShortcut.value = '⌘ V';
  }
});

const pick = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (file) {
    void take(file);
  }

  input.value = '';
};
</script>

<template>
  <form
    :aria-label="t('create.form')"
    novalidate
    class="mx-auto grid w-full max-w-[760px] gap-3 px-6"
    @submit.prevent="generate"
  >
    <UiInputGroup size="lg" :dragging="dragDepth > 0">
      <UiInputGroupAddon>
        <Link />
      </UiInputGroupAddon>
      <UiInputGroupInput
        ref="field"
        v-model="address"
        type="url"
        autocomplete="url"
        :aria-label="t('create.field')"
        :placeholder="t('create.placeholder')"
        :aria-invalid="status?.tone === 'error' || undefined"
        :aria-describedby="
          status?.tone === 'error' ? 'create-status' : undefined
        "
      />
      <UiButton
        type="button"
        variant="ghost"
        :aria-label="t('create.upload')"
        class="max-[560px]:w-10 max-[560px]:px-0"
        @click="picker?.click()"
      >
        <Image />
        <span class="max-[560px]:sr-only">{{ t('create.upload') }}</span>
      </UiButton>
      <UiButton type="submit" variant="default" size="lg">
        {{ t('create.generate') }}
        <ArrowRight />
      </UiButton>
    </UiInputGroup>
    <label for="create-screenshot-picker" hidden>
      {{ t('create.upload') }}
    </label>
    <input
      id="create-screenshot-picker"
      ref="picker"
      type="file"
      :accept="SCREENSHOT_TYPES.join(',')"
      hidden
      tabindex="-1"
      @change="pick"
    />
    <i18n-t
      keypath="create.help"
      tag="p"
      class="text-prose text-center text-[13px]/5"
    >
      <template #shortcut>
        <UiKbd>{{ pasteShortcut }}</UiKbd>
      </template>
    </i18n-t>
    <output
      id="create-status"
      aria-live="polite"
      :class="[
        'min-h-5 text-center text-sm/5',
        status?.tone === 'error' ? 'text-destructive' : 'text-prose'
      ]"
    >
      {{ status ? t(status.key) : '' }}
    </output>
    <div class="flex flex-wrap items-center justify-center gap-2">
      <span class="text-prose text-sm/5">{{ t('create.samples') }}</span>
      <UiButton
        v-for="sample in SAMPLES"
        :key="sample"
        type="button"
        variant="secondary"
        size="sm"
        @click="address = sample"
      >
        {{ sample }}
      </UiButton>
    </div>
  </form>
</template>
