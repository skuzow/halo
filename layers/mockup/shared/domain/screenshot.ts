import type { Upload } from './source';
import { readPixelSize } from './pixelSize';

export const SCREENSHOT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export const SCREENSHOT_MAX_BYTES = 10 * 1024 * 1024;

const SCREENSHOT_MAX_PIXELS = 64_000_000;

export type ScreenshotRefusal =
  { kind: 'wrongType' } | { kind: 'tooLarge' } | { kind: 'tooManyPixels' };

export type ScreenshotReading = Upload | ScreenshotRefusal;

export const readScreenshot = (file: File): ScreenshotReading => {
  if (!SCREENSHOT_TYPES.includes(file.type)) {
    return { kind: 'wrongType' };
  }

  if (file.size > SCREENSHOT_MAX_BYTES) {
    return { kind: 'tooLarge' };
  }

  return { kind: 'upload', file };
};

const readPixelCount = async (file: File) => {
  try {
    const size = readPixelSize(await file.arrayBuffer());

    return size && size.width * size.height;
  } catch {
    return undefined;
  }
};

export const checkPixels = async (
  upload: Upload
): Promise<ScreenshotReading> => {
  const pixels = await readPixelCount(upload.file);

  if (pixels !== undefined && pixels > SCREENSHOT_MAX_PIXELS) {
    return { kind: 'tooManyPixels' };
  }

  return upload;
};
