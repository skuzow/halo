import type { Palette } from './palette';
import { chroma } from './colour';

export const GREY_UP_TO = 0.04;

const CLEARLY_MORE = 0.01;

const GREY_FALLBACK = 1;

export const pickAccent = (palette: Palette) => {
  const darkestLast = [...palette.keys()].slice(1).concat(0);
  let accent = GREY_FALLBACK;
  let best = GREY_UP_TO;

  for (const index of darkestLast) {
    const swatchChroma = chroma(palette[index]!);

    if (swatchChroma > best + CLEARLY_MORE) {
      accent = index;
      best = swatchChroma;
    }
  }

  return accent;
};
