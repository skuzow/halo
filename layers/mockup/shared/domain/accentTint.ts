import { GREY_UP_TO } from './accent';
import { fromOklch, toOklab } from './colour';

export type Theme = 'dark' | 'light';

export type Tint = {
  fill: string;
  highlight: string;
  lowlight: string;
  foreground: string;
  ink: string;
  soft: string;
};

const FILL_LIGHTNESS: Record<Theme, number> = { dark: 0.84, light: 0.8 };

const LIGHT_INK_LIGHTNESS = 0.46;

const FOREGROUND_LIGHTNESS = 0.22;

const FOREGROUND_CHROMA_UP_TO = 0.06;

const SOFT: Record<Theme, { lightness: number; share: number }> = {
  dark: { lightness: 0.26, share: 0.35 },
  light: { lightness: 0.95, share: 0.25 }
};

const tintChroma = (accentChroma: number) =>
  Math.max(0.11, Math.min(0.2, accentChroma * 1.25));

export const accentTint = (accent: string, theme: Theme): Tint | null => {
  const [, a, b] = toOklab(accent);
  const accentChroma = Math.hypot(a, b);

  if (accentChroma < GREY_UP_TO) return null;

  const hue = Math.atan2(b, a);
  const amount = tintChroma(accentChroma);
  const lightness = FILL_LIGHTNESS[theme];
  const fill = fromOklch(lightness, amount, hue);
  const soft = SOFT[theme];

  return {
    fill,
    highlight: fromOklch(lightness + 0.045, amount * 0.95, hue),
    lowlight: fromOklch(lightness - 0.07, amount, hue),
    foreground: fromOklch(
      FOREGROUND_LIGHTNESS,
      Math.min(amount, FOREGROUND_CHROMA_UP_TO),
      hue
    ),
    ink:
      theme === 'dark'
        ? fill
        : fromOklch(LIGHT_INK_LIGHTNESS, amount * 0.9, hue),
    soft: fromOklch(soft.lightness, amount * soft.share, hue)
  };
};
