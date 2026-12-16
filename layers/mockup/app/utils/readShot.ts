import type { Palette } from '#layers/mockup/shared/domain/palette';
import { readPalette } from '#layers/mockup/shared/domain/palette';

export type Shot = {
  kind: 'shot';
  image: ImageBitmap;
  width: number;
  height: number;
  palette: Palette;
};

export type ShotReading = Shot | { kind: 'unreadable' };

const SAMPLE_SIZE = 48;

const samplePixels = (image: ImageBitmap) => {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  if (!context) return new Uint8ClampedArray();

  context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  return context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
};

const decode = async (screenshot: Blob) => {
  try {
    return await createImageBitmap(screenshot);
  } catch {
    return undefined;
  }
};

export const readShot = async (screenshot: Blob): Promise<ShotReading> => {
  const image = await decode(screenshot);

  if (!image) return { kind: 'unreadable' };

  return {
    kind: 'shot',
    image,
    width: image.width,
    height: image.height,
    palette: readPalette(samplePixels(image))
  };
};
