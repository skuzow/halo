import { vi } from 'vitest';
import { script as colorModeScript } from '#build/color-mode-options.mjs';

type Theme = 'light' | 'dark';

type ChangeListener = (event: { matches: boolean }) => void;

let systemTheme: Theme = 'light';
const listeners = new Map<ChangeListener, string>();

const matches = (media: string) =>
  media.replaceAll(' ', '') === `(prefers-color-scheme:${systemTheme})`;

const asksForTheme = (media: string) => media.includes('prefers-color-scheme');

const matchMedia = (media: string) => ({
  media,
  get matches() {
    return matches(media);
  },
  addEventListener: (_type: string, listener: ChangeListener) =>
    listeners.set(listener, media),
  removeEventListener: (_type: string, listener: ChangeListener) =>
    listeners.delete(listener)
});

export const switchSystemTheme = (theme: Theme) => {
  if (theme === systemTheme) return;

  systemTheme = theme;
  for (const [listener, media] of listeners) {
    if (asksForTheme(media)) listener({ matches: matches(media) });
  }
};

export const startInLightSystem = () => {
  vi.stubGlobal('matchMedia', matchMedia);
  switchSystemTheme('light');
};

export const detectSystemTheme = () => {
  startInLightSystem();
  new Function(colorModeScript)();
};
