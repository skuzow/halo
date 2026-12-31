import { useMounted } from '@vueuse/core';
import type { ColourScheme } from '#layers/capture/shared/domain/colourScheme';
import { COLOUR_SCHEMES } from '#layers/capture/shared/domain/colourScheme';

const findColourScheme = (value: unknown) =>
  COLOUR_SCHEMES.find((colourScheme) => colourScheme === value);

export const useColourScheme = () => {
  const colorMode = useColorMode();
  const isMounted = useMounted();

  const themeShown = computed(() =>
    isMounted.value ? findColourScheme(colorMode.value) : undefined
  );
  const picked = ref<ColourScheme>();
  const colourScheme = computed(() => picked.value ?? themeShown.value);

  const pickColourScheme = (value: unknown) => {
    picked.value = findColourScheme(value) ?? picked.value;
  };

  return { colourScheme, pickColourScheme };
};
