import type { Rgb } from './colour';
import { brightness, saturation, toHex } from './colour';

export type Palette = string[];

export const PALETTE_SIZE = 4;

export const FALLBACK_PALETTE: Palette = [
  '#141416',
  '#6b6b74',
  '#3a3a40',
  '#2a2a2e'
];

const OPAQUE_FROM = 128;

const DISTINCT_BEYOND = 48;

type Bin = { red: number; green: number; blue: number; count: number };

const binKey = (red: number, green: number, blue: number) =>
  ((red >> 4) << 8) | ((green >> 4) << 4) | (blue >> 4);

const binOpaquePixels = (pixels: ArrayLike<number>) => {
  const bins = new Map<number, Bin>();

  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3]! < OPAQUE_FROM) continue;

    const red = pixels[index]!;
    const green = pixels[index + 1]!;
    const blue = pixels[index + 2]!;
    const key = binKey(red, green, blue);
    const bin = bins.get(key) ?? { red: 0, green: 0, blue: 0, count: 0 };
    bin.red += red;
    bin.green += green;
    bin.blue += blue;
    bin.count += 1;
    bins.set(key, bin);
  }

  return [...bins.values()];
};

const scored = ({ red, green, blue, count }: Bin) => {
  const rgb: Rgb = [red / count, green / count, blue / count];

  return { rgb, score: count * (0.35 + saturation(rgb) * 1.65) };
};

const isDistinctFrom = (kept: Rgb[], rgb: Rgb) =>
  kept.every(
    (other) =>
      Math.hypot(other[0] - rgb[0], other[1] - rgb[1], other[2] - rgb[2]) >
      DISTINCT_BEYOND
  );

const darkestFirst = (colours: string[]) => {
  const darkest = colours.reduce(
    (dark, colour) => (brightness(colour) < brightness(dark) ? colour : dark),
    colours[0]!
  );

  return [darkest, ...colours.filter((colour) => colour !== darkest)];
};

const paddedToSize = (colours: string[]) => [
  ...colours,
  ...Array.from({ length: PALETTE_SIZE - colours.length }, () =>
    colours.at(-1)!
  )
];

export const readPalette = (pixels: ArrayLike<number>): Palette => {
  const ranked = binOpaquePixels(pixels)
    .map(scored)
    .sort((a, b) => b.score - a.score);
  const kept: Rgb[] = [];

  for (const { rgb } of ranked) {
    if (kept.length === PALETTE_SIZE) break;
    if (isDistinctFrom(kept, rgb)) kept.push(rgb);
  }

  if (!kept.length) return [...FALLBACK_PALETTE];

  return paddedToSize(darkestFirst(kept.map(toHex)));
};
