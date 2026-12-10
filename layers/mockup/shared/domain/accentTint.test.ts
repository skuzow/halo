import { describe, expect, it } from 'vitest';
import type { Theme } from './accentTint';
import { accentTint } from './accentTint';
import { contrast, toOklab } from './colour';

const GROUNDS: Record<Theme, string[]> = {
  dark: ['#000000', '#0c0d0e', '#16181a'],
  light: ['#ffffff', '#f2f3f3', '#e4e7e8']
};

const hslHex = (hue: number, saturation: number, lightness: number) => {
  const chromaAmount = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const channel = (offset: number) => {
    const turn = (offset + hue / 30) % 12;

    return (
      lightness -
      chromaAmount * Math.max(-1, Math.min(turn - 3, 9 - turn, 1)) * 0.5
    );
  };

  return `#${[0, 8, 4]
    .map((offset) =>
      Math.round(channel(offset) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
};

const HUES = Array.from({ length: 24 }, (_, step) => step * 15);

const ACCENTS = HUES.flatMap((hue) => [
  hslHex(hue, 0.7, 0.5),
  hslHex(hue, 0.6, 0.25),
  hslHex(hue, 0.9, 0.8)
]);

const THEMES: Theme[] = ['dark', 'light'];

const hueOf = (hex: string) => {
  const [, a, b] = toOklab(hex);

  return Math.atan2(b, a);
};

const hueDistance = (from: number, to: number) =>
  Math.abs(Math.atan2(Math.sin(from - to), Math.cos(from - to)));

describe('accentTint', () => {
  it.each(['#808080', '#101010', '#7c7c84', '#f0f0f0'])(
    'leaves the grey Accent %s to Halo’s own tint',
    (accent) => {
      expect(accentTint(accent, 'dark')).toBeNull();
      expect(accentTint(accent, 'light')).toBeNull();
    }
  );

  it.each(THEMES)(
    'keeps the foreground at 4.5:1 on the fill across hues in the %s theme',
    (theme) => {
      for (const accent of ACCENTS) {
        const tint = accentTint(accent, theme)!;

        expect(contrast(tint.foreground, tint.fill), accent).toBeGreaterThan(
          4.5
        );
        expect(
          contrast(tint.foreground, tint.lowlight),
          accent
        ).toBeGreaterThan(4.5);
      }
    }
  );

  it.each(THEMES)(
    'keeps the ink at 4.5:1 on every ground across hues in the %s theme',
    (theme) => {
      for (const accent of ACCENTS) {
        const tint = accentTint(accent, theme)!;

        for (const ground of GROUNDS[theme]) {
          expect(contrast(tint.ink, ground), accent).toBeGreaterThan(4.5);
        }
      }
    }
  );

  it.each(THEMES)(
    'takes the hue from the Accent and fixes the lightness in the %s theme',
    (theme) => {
      const fills = ACCENTS.map((accent) => accentTint(accent, theme)!.fill);
      const lightnesses = fills.map((fill) => toOklab(fill)[0]);

      fills.forEach((fill, index) => {
        expect(
          hueDistance(hueOf(fill), hueOf(ACCENTS[index]!)),
          ACCENTS[index]
        ).toBeLessThan(0.15);
      });
      expect(Math.max(...lightnesses) - Math.min(...lightnesses)).toBeLessThan(
        0.01
      );
    }
  );

  it('lights the dark theme’s fill more than the light theme’s', () => {
    const accent = '#2a7d94';

    expect(toOklab(accentTint(accent, 'dark')!.fill)[0]).toBeCloseTo(0.84, 2);
    expect(toOklab(accentTint(accent, 'light')!.fill)[0]).toBeCloseTo(0.8, 2);
  });
});
