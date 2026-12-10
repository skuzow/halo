<script setup lang="ts">
import { ArrowRight, Download } from '@lucide/vue';
import type { MockupPainting } from '#layers/mockup/app/utils/paintMockup';
import type { Palette } from '#layers/mockup/shared/domain/palette';
import { drawNotFoundShot } from '#layers/mockup/app/utils/drawNotFoundShot';
import {
  paintMockup,
  stopPainting
} from '#layers/mockup/app/utils/paintMockup';
import { saveMockupPng } from '#layers/mockup/app/utils/saveMockupPng';
import { CANVAS_SIZES, defaultLook } from '#layers/mockup/shared/domain/look';

const BLUES: Palette = ['#0a0d1a', '#2b3a7a', '#4c62c4', '#1a2350'];

const ACCENT = BLUES.indexOf('#4c62c4');

const EXPORT_SCALE = 2;

const FILENAME = 'halo-404.png';

const { t } = useI18n();

const requestURL = useRequestURL();
const route = useRoute();

const address = `${requestURL.host}${route.path}`;

const canvasSize = CANVAS_SIZES.og;

const pixels = {
  width: canvasSize.width * EXPORT_SCALE,
  height: canvasSize.height * EXPORT_SCALE
};

const stage = useTemplateRef<HTMLCanvasElement>('stage');

let shown: ImageBitmap | undefined;

let painting: MockupPainting | undefined;

type DownloadState = 'idle' | 'rendering' | 'saved' | 'failed';

const downloadState = ref<DownloadState>('idle');

const painted = ref(false);

const canDownload = computed(
  () => painted.value && downloadState.value !== 'rendering'
);

const status = computed(() =>
  downloadState.value === 'idle'
    ? ''
    : t(`notFound.status.${downloadState.value}`, { file: FILENAME })
);

onMounted(async () => {
  const image = await drawNotFoundShot();

  if (!stage.value) {
    image.close();
    return;
  }

  shown = image;
  painting = {
    look: { ...defaultLook(ACCENT), address },
    shot: { image, width: image.width, height: image.height, palette: BLUES },
    ...pixels
  };
  await paintMockup(stage.value, painting);
  painted.value = true;
});

const download = async () => {
  if (!painting || !canDownload.value) return;

  downloadState.value = 'rendering';
  try {
    await saveMockupPng(painting, FILENAME);
    downloadState.value = 'saved';
  } catch {
    downloadState.value = 'failed';
  }
};

onBeforeUnmount(() => {
  if (stage.value) stopPainting(stage.value);
  shown?.close();
});
</script>

<template>
  <section
    class="flex flex-col items-center gap-7 px-6 pt-14 pb-16 text-center"
  >
    <h1 class="text-hero text-foreground max-w-[720px]">
      {{ t('notFound.hero') }}
    </h1>
    <p
      class="text-muted-foreground -mt-2 max-w-[480px] text-[17px]/[26px] text-pretty"
    >
      {{ t('notFound.lede') }}
    </p>
    <canvas
      ref="stage"
      role="img"
      :aria-label="t('notFound.stage', { address })"
      :width="canvasSize.width"
      :height="canvasSize.height"
      class="block aspect-[1200/630] h-auto w-[min(100%,880px)] rounded-md bg-[#0a0d1a] shadow-[0_0_0_1px_var(--border),0_20px_50px_rgb(0_0_0/0.25)]"
    />
    <div
      role="toolbar"
      :aria-label="t('notFound.toolbar')"
      class="bg-card sheen-panel shadow-panel inline-flex max-w-full flex-wrap items-center gap-1 rounded-md p-1"
    >
      <span
        class="text-muted-foreground inline-flex items-center gap-2 px-2.5 font-mono text-[13px]/5 max-[420px]:hidden"
      >
        {{ pixels.width }} × {{ pixels.height }}
      </span>
      <UiButton size="sm" :disabled="!canDownload" @click="download">
        <Download />
        {{ t('notFound.download') }}
      </UiButton>
      <UiButton as-child variant="ghost" size="sm">
        <NuxtLinkLocale to="/">
          {{ t('site.open') }}
          <ArrowRight />
        </NuxtLinkLocale>
      </UiButton>
    </div>
    <p
      role="status"
      class="text-muted-foreground -mt-3 min-h-[22px] text-[13px]/5"
    >
      {{ status }}
    </p>
  </section>
</template>
