<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue';
import { ArrowRight, Image, Link } from '@lucide/vue';
import type { HandOffOutcome } from '#layers/mockup/app/utils/handOffSource';
import type { Source } from '#layers/mockup/shared/domain/source';
import { handOffSource } from '#layers/mockup/app/utils/handOffSource';
import {
  SCREENSHOT_TYPES,
  readScreenshot
} from '#layers/mockup/shared/domain/screenshot';
import { readWebAddress } from '#layers/mockup/shared/domain/webAddress';

type Status =
  | {
      tone: 'error';
      key:
        | 'create.empty'
        | 'create.invalid'
        | 'create.wrongType'
        | 'create.tooLarge';
    }
  | { tone: 'info'; key: `create.${HandOffOutcome}` };

const SAMPLES = ['skuz.link', 'vuejs.org', 'shadcn-vue.com'];

const { t } = useI18n();

const address = ref('');
const status = ref<Status>();
const field = useTemplateRef<ComponentPublicInstance>('field');
const picker = useTemplateRef<HTMLInputElement>('picker');

watch(address, () => {
  status.value = undefined;
});

const handOff = (source: Source): Status => ({
  tone: 'info',
  key: `create.${handOffSource(source)}`
});

const statusFor = (typed: string): Status => {
  const reading = readWebAddress(typed);

  if (reading.kind === 'empty') {
    return { tone: 'error', key: 'create.empty' };
  }

  if (reading.kind === 'invalid') {
    return { tone: 'error', key: 'create.invalid' };
  }

  return handOff({ kind: 'address', url: reading.href });
};

const generate = () => {
  status.value = statusFor(address.value);

  if (status.value.key === 'create.empty') {
    (field.value?.$el as HTMLInputElement | undefined)?.focus();
  }
};

const screenshotStatus = (file: File): Status => {
  const reading = readScreenshot(file);

  if (reading.kind !== 'screenshot') {
    return { tone: 'error', key: `create.${reading.kind}` };
  }

  return handOff({ kind: 'upload', file: reading.file });
};

const take = (file: File) => {
  status.value = screenshotStatus(file);
};

const pasteScreenshot = (event: ClipboardEvent) => {
  const file = event.clipboardData?.files[0];

  if (file?.type.startsWith('image/')) {
    event.preventDefault();
    take(file);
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
    take(file);
  }
};

const PAGE_LISTENERS = {
  paste: pasteScreenshot,
  dragenter: enterDrag,
  dragleave: leaveDrag,
  dragover: acceptDrag,
  drop: dropScreenshot
} as const;

onMounted(() => {
  for (const [type, listener] of Object.entries(PAGE_LISTENERS)) {
    document.addEventListener(type, listener as EventListener);
  }
});

onBeforeUnmount(() => {
  for (const [type, listener] of Object.entries(PAGE_LISTENERS)) {
    document.removeEventListener(type, listener as EventListener);
  }
});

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
    take(file);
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
        type="text"
        inputmode="url"
        autocomplete="url"
        :aria-label="t('create.field')"
        :placeholder="t('create.placeholder')"
        :aria-invalid="status?.tone === 'error' || undefined"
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
    <input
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
    <p
      role="status"
      :class="[
        'min-h-5 text-center text-sm/5',
        status?.tone === 'error' ? 'text-destructive' : 'text-prose'
      ]"
    >
      {{ status ? t(status.key) : '' }}
    </p>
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
