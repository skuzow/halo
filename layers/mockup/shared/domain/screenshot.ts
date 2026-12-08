import type { Source } from './source';

export const SCREENSHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const SCREENSHOT_MAX_BYTES = 10 * 1024 * 1024;

export type ScreenshotReading =
  | Extract<Source, { kind: 'upload' }>
  | { kind: 'wrongType' }
  | { kind: 'tooLarge' };

export const readScreenshot = (file: File): ScreenshotReading => {
  if (!SCREENSHOT_TYPES.includes(file.type)) {
    return { kind: 'wrongType' };
  }

  if (file.size > SCREENSHOT_MAX_BYTES) {
    return { kind: 'tooLarge' };
  }

  return { kind: 'upload', file };
};
