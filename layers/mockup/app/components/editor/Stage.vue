<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core';
import type { Look } from '#layers/mockup/shared/domain/look';
import type { ReplaceRefusal } from '#layers/mockup/app/composables/useMockupEditor';
import type { Shot } from '#layers/mockup/app/utils/readShot';
import { CANVAS_SIZES } from '#layers/mockup/shared/domain/look';
import { paintMockup } from '#layers/mockup/app/utils/paintMockup';

const {
  name,
  look = undefined,
  shot = undefined,
  refusal = undefined
} = defineProps<{
  name: string;
  look?: Look;
  shot?: Shot;
  refusal?: ReplaceRefusal;
}>();

const emit = defineEmits<{ replace: [file: File] }>();

const { t } = useI18n();

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const shown = shallowRef({ width: 0, height: 0 });

const measure = () => {
  const rect = canvas.value?.getBoundingClientRect();

  if (rect) shown.value = { width: rect.width, height: rect.height };
};

useResizeObserver(canvas, measure);
onMounted(measure);

const size = computed(() => CANVAS_SIZES[look?.canvas ?? 'og']);

watchEffect(() => {
  if (!canvas.value || !look || !shot || !shown.value.width) return;

  const scale = window.devicePixelRatio || 1;

  void paintMockup(canvas.value, {
    look,
    palette: shot.palette,
    shot,
    width: Math.round(shown.value.width * scale),
    height: Math.round(shown.value.height * scale),
    scale
  });
});
</script>

<template>
  <section
    :aria-label="t('editor.preview')"
    class="bg-background flex min-w-0 flex-none flex-col items-center justify-center gap-4 bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[20px_20px] px-4 py-5 sm:p-6 lg:flex-[999_1_560px] lg:px-8 lg:pt-7 lg:pb-5"
  >
    <div
      class="flex w-full items-center justify-center lg:[container-type:size] lg:min-h-0 lg:flex-1"
      :style="{ '--stage-ratio': size.width / size.height }"
    >
      <div
        class="relative w-[min(100%,calc((100svh-200px)*var(--stage-ratio)))] flex-none overflow-hidden rounded-md shadow-[0_0_0_1px_var(--border),0_20px_50px_rgb(0_0_0/0.25)] lg:w-[min(100cqw,100cqh*var(--stage-ratio))]"
        :class="{
          'bg-checker-b bg-[conic-gradient(var(--checker-a)_25%,transparent_0_50%,var(--checker-a)_0_75%,transparent_0)] bg-size-[16px_16px]':
            look?.style === 'none'
        }"
        :style="{ aspectRatio: `${size.width} / ${size.height}` }"
      >
        <canvas
          ref="canvas"
          role="img"
          :aria-label="t('editor.mockupOf', { name })"
          class="block size-full"
        />
        <p
          v-if="!shot"
          class="text-muted-foreground absolute inset-0 grid place-items-center text-[13px]/5"
        >
          {{ t('editor.reading') }}
        </p>
      </div>
    </div>
    <EditorShotToolbar
      v-if="shot"
      :name="name"
      :refusal="refusal"
      @replace="emit('replace', $event)"
    />
  </section>
</template>
