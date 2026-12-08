import { useDocumentVisibility, usePreferredReducedMotion } from '@vueuse/core';
import { createRenderer, parseConfig, resolveConfig } from 'hazeglow/core';
import type { GradientConfig, Renderer } from 'hazeglow/core';
import type { MaybeRefOrGetter, Ref } from 'vue';

const FRAME_MS = 1000 / 60;
const FRAME_TOLERANCE_MS = 1;
const MAX_STEP_SECONDS = 0.1;
const PIXEL_BUDGET = 2560 * 1600;

const bufferSize = (canvas: HTMLCanvasElement, maxSize: number) => {
  const pixelRatio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth * pixelRatio;
  const height = canvas.clientHeight * pixelRatio;
  const scale = Math.min(
    1,
    maxSize / Math.max(width, height, 1),
    Math.sqrt(PIXEL_BUDGET / Math.max(width * height, 1))
  );

  return [
    Math.max(1, Math.round(width * scale)),
    Math.max(1, Math.round(height * scale))
  ] as const;
};

export const useHaze = (
  canvas: Readonly<Ref<HTMLCanvasElement | null>>,
  config: MaybeRefOrGetter<GradientConfig>,
  paused: MaybeRefOrGetter<boolean>
) => {
  const supported = ref<boolean>();
  const drawing = ref(false);
  const colorMode = useColorMode();
  const onScreen = ref(true);
  const tabVisibility = useDocumentVisibility();
  const motion = usePreferredReducedMotion();

  let renderer: Renderer | null = null;
  let resolved: GradientConfig | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let viewportObserver: IntersectionObserver | undefined;
  let time = 0;
  let frame = 0;
  let lastDrawn: number | undefined;

  const draw = () => {
    if (renderer && resolved) renderer.render(resolved, time);
  };

  const resolveColours = () => {
    if (canvas.value) {
      resolved = resolveConfig(parseConfig(toValue(config)), canvas.value);
    }
  };

  const fitBuffer = () => {
    if (!renderer || !canvas.value) return;
    renderer.resize(...bufferSize(canvas.value, renderer.maxSize));
    draw();
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (lastDrawn === undefined) {
      lastDrawn = now;
      return;
    }
    const elapsed = now - lastDrawn;
    if (elapsed < FRAME_MS - FRAME_TOLERANCE_MS) return;
    lastDrawn = now;
    time += Math.min(elapsed / 1000, MAX_STEP_SECONDS) * (resolved?.speed ?? 1);
    draw();
  };

  const startLoop = () => {
    lastDrawn = undefined;
    frame = requestAnimationFrame(tick);
  };

  const stopLoop = () => {
    cancelAnimationFrame(frame);
  };

  const canAnimate = computed(
    () => supported.value === true && motion.value === 'no-preference'
  );

  const animating = computed(
    () =>
      canAnimate.value &&
      onScreen.value &&
      !toValue(paused) &&
      tabVisibility.value === 'visible'
  );

  watch(animating, (isAnimating) => (isAnimating ? startLoop() : stopLoop()));

  const reportUnsupported = () => {
    supported.value = false;
    drawing.value = false;
  };

  const start = (element: HTMLCanvasElement) => {
    renderer = createRenderer(element);
    if (!renderer) {
      reportUnsupported();
      return;
    }
    supported.value = true;
    resolveColours();
    fitBuffer();
    renderer.ready.then((ready) => {
      if (ready && renderer) drawing.value = true;
      else if (!ready) reportUnsupported();
    });
    resizeObserver = new ResizeObserver(fitBuffer);
    resizeObserver.observe(element);
    viewportObserver = new IntersectionObserver((entries) => {
      onScreen.value = entries.at(-1)?.isIntersecting ?? onScreen.value;
    });
    viewportObserver.observe(element);
  };

  watch(
    canvas,
    (element) => {
      if (element && !renderer && supported.value === undefined) start(element);
    },
    { flush: 'post', immediate: true }
  );

  watch(
    [() => colorMode.value, () => toValue(config)],
    () => {
      resolveColours();
      draw();
    },
    { flush: 'post' }
  );

  onBeforeUnmount(() => {
    stopLoop();
    resizeObserver?.disconnect();
    viewportObserver?.disconnect();
    renderer?.dispose();
    renderer = null;
  });

  return { supported, drawing, canAnimate };
};
