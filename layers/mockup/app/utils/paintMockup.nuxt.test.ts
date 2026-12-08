import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockupPainting } from './paintMockup';
import { paintMockup } from './paintMockup';
import { defaultLook } from '#layers/mockup/shared/domain/look';

const PALETTE = ['#0a0a0b', '#2a7d94', '#45d1f2', '#13404f'];

const writtenText: string[] = [];

const recordingContext = (): CanvasRenderingContext2D => {
  const context: Record<PropertyKey, unknown> = {
    fillText: (text: string) => writtenText.push(text),
    measureText: () => ({ width: 0 }),
    createImageData: (width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4)
    })
  };

  return new Proxy(context, {
    get: (target, key) =>
      key in target ? target[key] : () => recordingContext()
  }) as unknown as CanvasRenderingContext2D;
};

const painting = (address: string): MockupPainting => ({
  look: { ...defaultLook(1), address },
  shot: {
    image: {} as ImageBitmap,
    width: 1440,
    height: 900,
    palette: PALETTE
  },
  width: 600,
  height: 315
});

let releaseFont = () => {};

beforeEach(() => {
  writtenText.length = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => recordingContext() as never
  );
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      load: () =>
        new Promise((resolve) => {
          releaseFont = () => resolve([]);
        })
    }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'fonts');
});

describe('paintMockup', () => {
  it('writes the address once its font has loaded', async () => {
    const canvas = document.createElement('canvas');

    const painted = paintMockup(canvas, painting('halo.skuz.dev'));
    releaseFont();
    await painted;

    expect(writtenText).toEqual(['halo.skuz.dev']);
  });

  it('drops an older paint still waiting for the font once a newer one starts', async () => {
    const canvas = document.createElement('canvas');

    const older = paintMockup(canvas, painting('halo.skuz.dev'));
    await paintMockup(canvas, painting(''));
    releaseFont();
    await older;

    expect(writtenText).toEqual([]);
  });
});
