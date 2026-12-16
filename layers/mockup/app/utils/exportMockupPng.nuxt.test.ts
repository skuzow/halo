import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MockupPainting } from './paintMockup';
import { exportMockupPng } from './exportMockupPng';
import { paintMockup } from './paintMockup';
import { defaultLook } from '#layers/mockup/shared/domain/look';

vi.mock(import('./paintMockup'), () => ({ paintMockup: vi.fn() }));

const painting: MockupPainting = {
  look: { ...defaultLook(1), canvas: 'og' },
  shot: {
    image: { width: 1440, height: 900 } as ImageBitmap,
    width: 1440,
    height: 900,
    palette: ['#0a0a0b', '#2a7d94', '#45d1f2', '#13404f']
  },
  width: 600,
  height: 315
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('exportMockupPng', () => {
  it('offers no file when the Mockup was not painted', async () => {
    vi.mocked(paintMockup).mockResolvedValue(false);
    const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');

    await expect(exportMockupPng(painting, 'halo.png')).rejects.toThrow();
    expect(encode).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });
});
