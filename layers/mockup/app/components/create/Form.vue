<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue';
import { ArrowRight, Image, Link, LoaderCircle } from '@lucide/vue';
import { defaultDocument, useEventListener } from '@vueuse/core';
import { isNavigationFailure } from 'vue-router';
import type {
  EditorRefusal,
  FinishedCapture,
  HandedOffSource
} from '#layers/mockup/app/utils/handOffSource';
import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import type { Source } from '#layers/mockup/shared/domain/source';
import { requestCapture } from '#layers/capture/app/utils/requestCapture';
import {
  dropHandedOffSource,
  handOffSource,
  hasHandedOffSource,
  takeEditorRefusal
} from '#layers/mockup/app/utils/handOffSource';
import type { ScreenshotReading } from '#layers/mockup/shared/domain/screenshot';
import type { WebAddressReading } from '#layers/capture/shared/domain/webAddress';
import {
  SCREENSHOT_TYPES,
  readScreenshot
} from '#layers/mockup/shared/domain/screenshot';
import {
  readWebAddress,
  tidyWebAddress
} from '#layers/capture/shared/domain/webAddress';

type Refusal = Exclude<WebAddressReading | ScreenshotReading, Source>;

type Status =
  | {
      tone: 'error';
      key: `create.${Refusal['kind'] | CaptureFailure | EditorRefusal}`;
    }
  | { tone: 'info'; key: 'create.capturing' | 'create.retrying' };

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
const router = useRouter();

const address = ref('');
const editorRefusal = takeEditorRefusal();
const runningCapture = shallowRef<AbortController>();
const isCapturing = computed(() => runningCapture.value !== undefined);
const status = ref<Status | undefined>(
  editorRefusal && { tone: 'error', key: `create.${editorRefusal}` }
);
const field = useTemplateRef<ComponentPublicInstance>('field');
const picker = useTemplateRef<HTMLInputElement>('picker');

let finishedCapture: FinishedCapture | undefined;

const dropCapture = () => {
  runningCapture.value?.abort();
  runningCapture.value = undefined;
  status.value = undefined;
  if (finishedCapture) dropHandedOffSource(finishedCapture);
};

const isEditor = (path: string) => path === localePath('/editor');

const stopRefusingEmptyEditor = router.beforeResolve(
  (to) => !isEditor(to.path) || hasHandedOffSource()
);

watch(address, dropCapture);

onBeforeRouteLeave((to) => {
  if (!isEditor(to.path)) dropCapture();
});

onBeforeUnmount(() => {
  stopRefusingEmptyEditor();
  runningCapture.value?.abort();
});

const refuse = (kind: Refusal['kind'] | CaptureFailure) => {
  status.value = { tone: 'error', key: `create.${kind}` };
};

const openEditor = async (source: HandedOffSource) => {
  handOffSource(source);
  status.value = undefined;

  const failure = await navigateTo(localePath('/editor'));
  if (isNavigationFailure(failure)) dropHandedOffSource(source);
};

const capture = async (url: string, typed: string) => {
  const running = new AbortController();
  runningCapture.value = running;
  status.value = { tone: 'info', key: 'create.capturing' };

  const answer = await requestCapture(url, {
    signal: running.signal,
    onRetry: () => {
      status.value = { tone: 'info', key: 'create.retrying' };
    }
  });

  if (answer.kind === 'dropped') return;

  if (answer.kind === 'captured') {
    finishedCapture = {
      kind: 'capture',
      address: tidyWebAddress(url, typed),
      screenshot: answer.screenshot
    };
    await openEditor(finishedCapture);
  } else {
    refuse(answer.kind);
  }

  if (runningCapture.value === running) runningCapture.value = undefined;
};

const generate = async () => {
  if (isCapturing.value) return;

  const reading = readWebAddress(address.value);

  if (isRefusal(reading)) {
    refuse(reading.kind);
    if (reading.kind === 'empty')
      (field.value?.$el as HTMLInputElement | undefined)?.focus();
    return;
  }

  await capture(reading.url, address.value);
};

const take = async (file: File) => {
  const reading = readScreenshot(file);

  if (isRefusal(reading)) {
    refuse(reading.kind);
  } else {
    dropCapture();
    await openEditor(reading);
  }
};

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
      <UiButton
        type="submit"
        variant="default"
        size="lg"
        :aria-disabled="isCapturing || undefined"
      >
        {{ t('create.generate') }}
        <LoaderCircle
          v-if="isCapturing"
          class="animate-spin motion-reduce:animate-none"
        />
        <ArrowRight v-else />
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
