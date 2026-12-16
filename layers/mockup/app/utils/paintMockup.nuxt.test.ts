import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockupPainting } from './paintMockup';
import { paintMockup, stopPainting } from './paintMockup';
import { defaultLook } from '#layers/mockup/shared/domain/look';

const PALETTE = ['#0a0a0b', '#2a7d94', '#45d1f2', '#13404f'];

const writtenText: string[] = [];

const canvasFills: string[] = [];

const recordingContext = (): CanvasRenderingContext2D => {
  const context: Record<PropertyKey, unknown> = {
    fillText: (text: string) => writtenText.push(text),
    fillRect(x: number, y: number, width: number, height: number) {
      if (x === 0 && y === 0 && width === 600 && height === 315)
        canvasFills.push(
          typeof this.fillStyle === 'string' ? this.fillStyle : 'pattern'
        );
    },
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

const painting = (
  address: string,
  image = { width: 1440, height: 900 } as ImageBitmap
): MockupPainting => ({
  look: { ...defaultLook(1), canvas: 'og', address },
  shot: {
    image,
    width: 1440,
    height: 900,
    palette: PALETTE
  },
  width: 600,
  height: 315
});

let releaseFont = () => {};

let failFont = () => {};

beforeEach(() => {
  writtenText.length = 0;
  canvasFills.length = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => recordingContext() as never
  );
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: {
      load: () =>
        new Promise((resolve, reject) => {
          releaseFont = () => resolve([]);
          failFont = () => reject(new Error('font unavailable'));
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

    expect(await painted).toBe(true);
    expect(writtenText).toEqual(['halo.skuz.dev']);
  });

  it('drops an older paint still waiting for the font once a newer one starts', async () => {
    const canvas = document.createElement('canvas');

    const older = paintMockup(canvas, painting('halo.skuz.dev'));
    expect(await paintMockup(canvas, painting(''))).toBe(true);
    releaseFont();

    expect(await older).toBe(false);

    expect(writtenText).toEqual([]);
  });

  it('writes the address in the fallback font when its font fails to load', async () => {
    const canvas = document.createElement('canvas');

    const painted = paintMockup(canvas, painting('halo.skuz.dev'));
    failFont();
    await painted;

    expect(writtenText).toEqual(['halo.skuz.dev']);
  });

  it('drops an older paint whose font failed once a newer one starts', async () => {
    const canvas = document.createElement('canvas');

    const older = paintMockup(canvas, painting('halo.skuz.dev'));
    await paintMockup(canvas, painting(''));
    failFont();
    await older;

    expect(writtenText).toEqual([]);
  });

  it('drops a paint still waiting for the font once its canvas stops painting', async () => {
    const canvas = document.createElement('canvas');

    const painted = paintMockup(canvas, painting('halo.skuz.dev'));
    stopPainting(canvas);
    releaseFont();

    expect(await painted).toBe(false);

    expect(writtenText).toEqual([]);
  });

  it('drops a paint still waiting for the font once its Shot is closed', async () => {
    const canvas = document.createElement('canvas');
    const image = { width: 1440, height: 900 };

    const painted = paintMockup(
      canvas,
      painting('halo.skuz.dev', image as ImageBitmap)
    );
    Object.assign(image, { width: 0, height: 0 });
    releaseFont();

    expect(await painted).toBe(false);
    expect(writtenText).toEqual([]);
  });

  it('paints the background fill over the whole canvas before the Backdrop', async () => {
    const plain = painting('');
    plain.look.style = 'solid';
    await paintMockup(document.createElement('canvas'), plain);
    const backdropFills = [...canvasFills];
    canvasFills.length = 0;

    await paintMockup(document.createElement('canvas'), {
      ...plain,
      background: '#ffffff'
    });

    expect(backdropFills).not.toEqual([]);
    expect(canvasFills).toEqual(['#ffffff', ...backdropFills]);
  });

  it('fills nothing over the whole canvas without a background fill or Backdrop', async () => {
    const transparent = painting('');
    transparent.look.style = 'none';

    await paintMockup(document.createElement('canvas'), transparent);

    expect(canvasFills).toEqual([]);
  });

  it('reports whether it painted the canvas', async () => {
    const drawn = await paintMockup(
      document.createElement('canvas'),
      painting('')
    );
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);

    const undrawn = await paintMockup(
      document.createElement('canvas'),
      painting('')
    );

    expect([drawn, undrawn]).toEqual([true, false]);
  });

  it('reports a dropped paint as not painted', async () => {
    const canvas = document.createElement('canvas');

    const older = paintMockup(canvas, painting('halo.skuz.dev'));
    await paintMockup(canvas, painting(''));
    releaseFont();

    expect(await older).toBe(false);
  });
});
