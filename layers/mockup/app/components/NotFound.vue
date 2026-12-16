<script setup lang="ts">
import { ArrowRight, Download } from '@lucide/vue';
import type { MockupPainting } from '#layers/mockup/app/utils/paintMockup';
import type { CanvasName } from '#layers/mockup/shared/domain/look';
import type { Palette } from '#layers/mockup/shared/domain/palette';
import { drawNotFoundShot } from '#layers/mockup/app/utils/drawNotFoundShot';
import {
  paintMockup,
  stopPainting
} from '#layers/mockup/app/utils/paintMockup';
import { exportMockupPng } from '#layers/mockup/app/utils/exportMockupPng';
import { CANVAS_SIZES, defaultLook } from '#layers/mockup/shared/domain/look';

const NIGHT = '#0a0d1a';

const ACCENT_BLUE = '#4c62c4';

const BLUES: Palette = [NIGHT, '#2b3a7a', ACCENT_BLUE, '#1a2350'];

const ACCENT = BLUES.indexOf(ACCENT_BLUE);

const EXPORT_SCALE = 2;

const FILENAME = 'halo-404.png';

const { t } = useI18n();

const requestURL = useRequestURL();
const route = useRoute();

const address = `${requestURL.host}${route.path}`;

const CANVAS: CanvasName = 'og';

const canvasSize = CANVAS_SIZES[CANVAS];

const pixels = {
  width: canvasSize.width * EXPORT_SCALE,
  height: canvasSize.height * EXPORT_SCALE
};

const stage = useTemplateRef<HTMLCanvasElement>('stage');

let painting: MockupPainting | undefined;

let unmounted = false;

type ExportState = 'idle' | 'rendering' | 'saved' | 'failed';

const exportState = ref<ExportState>('idle');

const painted = ref(false);

const canExport = computed(
  () => painted.value && exportState.value !== 'rendering'
);

const status = computed(() =>
  exportState.value === 'idle'
    ? ''
    : t(`notFound.status.${exportState.value}`, { file: FILENAME })
);

onMounted(async () => {
  const image = await drawNotFoundShot();

  if (!stage.value) {
    image.close();
    return;
  }

  painting = {
    look: { ...defaultLook(ACCENT), canvas: CANVAS, address },
    shot: { image, width: image.width, height: image.height, palette: BLUES },
    ...pixels
  };
  painted.value = await paintMockup(stage.value, painting);
});

const releaseShotOnceIdle = () => {
  if (unmounted && exportState.value !== 'rendering')
    painting?.shot.image.close();
};

const exportPng = async () => {
  if (!painting || !canExport.value) return;

  exportState.value = 'rendering';
  try {
    await exportMockupPng(painting, FILENAME);
    exportState.value = 'saved';
  } catch {
    exportState.value = 'failed';
  } finally {
    releaseShotOnceIdle();
  }
};

onBeforeUnmount(() => {
  if (stage.value) stopPainting(stage.value);
  unmounted = true;
  releaseShotOnceIdle();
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
    <div
      :style="{ backgroundColor: NIGHT }"
      class="relative aspect-[1200/630] w-[min(100%,880px)] overflow-hidden rounded-md shadow-[0_0_0_1px_var(--border),0_20px_50px_rgb(0_0_0/0.25)]"
    >
      <canvas
        ref="stage"
        :width="canvasSize.width"
        :height="canvasSize.height"
        class="block size-full"
      />
      <svg
        role="img"
        :aria-label="t('notFound.stage', { address })"
        class="absolute inset-0 size-full"
      />
    </div>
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
      <UiButton size="sm" :disabled="!canExport" @click="exportPng">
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
    <output
      aria-live="polite"
      class="text-muted-foreground -mt-3 block min-h-[22px] text-[13px]/5"
    >
      {{ status }}
    </output>
  </section>
</template>
