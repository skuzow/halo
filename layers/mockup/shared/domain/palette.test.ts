import { describe, expect, it } from 'vitest';
import { FALLBACK_PALETTE, readPalette } from './palette';

type Pixel = [number, number, number, number?];

const pixels = (...runs: [Pixel, number][]) =>
  new Uint8ClampedArray(
    runs.flatMap(([[red, green, blue, alpha = 255], count]) =>
      Array.from({ length: count }, () => [red, green, blue, alpha]).flat()
    )
  );

describe('readPalette', () => {
  it('reads four distinct colours with the darkest first', () => {
    const palette = readPalette(
      pixels(
        [[240, 240, 240], 40],
        [[20, 20, 30], 30],
        [[230, 60, 40], 20],
        [[40, 120, 220], 10]
      )
    );

    expect(palette).toEqual(['#14141e', '#e63c28', '#2878dc', '#f0f0f0']);
  });

  it('averages colours that share a 4-bit bin', () => {
    const palette = readPalette(pixels([[16, 32, 48], 5], [[31, 47, 63], 5]));

    expect(palette).toEqual(['#182838', '#182838', '#182838', '#182838']);
  });

  it('skips a colour within 48 RGB units of one already kept and repeats the last to fill four', () => {
    const palette = readPalette(
      pixels([[200, 0, 0], 20], [[220, 20, 20], 10], [[0, 0, 200], 5])
    );

    expect(palette).toEqual(['#0000c8', '#c80000', '#c80000', '#c80000']);
  });

  it('keeps a colour just over 48 RGB units away', () => {
    const palette = readPalette(pixels([[0, 0, 0], 20], [[49, 0, 0], 10]));

    expect(palette).toEqual(['#000000', '#310000', '#310000', '#310000']);
  });

  it('ranks saturated colours above a larger grey area', () => {
    const palette = readPalette(
      pixels(
        [[128, 128, 128], 30],
        [[0, 160, 0], 10],
        [[0, 0, 0], 1],
        [[255, 255, 0], 1]
      )
    );

    expect(palette).toEqual(['#000000', '#00a000', '#808080', '#ffff00']);
  });

  it('skips pixels with alpha under 128', () => {
    const palette = readPalette(
      pixels([[255, 0, 0, 127], 100], [[0, 255, 0, 128], 1])
    );

    expect(palette).toEqual(['#00ff00', '#00ff00', '#00ff00', '#00ff00']);
  });

  it.each([
    ['a fully transparent image', pixels([[255, 0, 0, 0], 100])],
    ['no pixels', pixels()]
  ])('falls back to the fixed Palette for %s', (_name, input) => {
    expect(readPalette(input)).toEqual(FALLBACK_PALETTE);
  });
});
