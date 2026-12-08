import type { Ref } from 'vue';
import { useResizeObserver } from '@vueuse/core';

export const useDevicePixelSize = (element: Ref<HTMLElement | null>) => {
  const shown = shallowRef({ width: 0, height: 0 });

  const measure = () => {
    const rect = element.value?.getBoundingClientRect();

    if (rect) shown.value = { width: rect.width, height: rect.height };
  };

  useResizeObserver(element, measure);
  onMounted(measure);

  return computed(() => {
    const ratio = window.devicePixelRatio || 1;

    return {
      width: Math.round(shown.value.width * ratio),
      height: Math.round(shown.value.height * ratio)
    };
  });
};
