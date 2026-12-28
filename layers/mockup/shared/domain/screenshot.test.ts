import { describe, expect, it, vi } from 'vitest';
import {
  extendedWebpHeader,
  headerFile,
  jpegHeader,
  jpegHeaderAfterThumbnailAndTables,
  losslessWebpHeader,
  lossyWebpHeader,
  pngHeader,
  progressiveJpegHeader
} from '#layers/mockup/app/testing/screenshotHeader';
import { SCREENSHOT_TYPES, hasTooManyPixels } from './screenshot';

const AT_THE_LIMIT = { width: 8000, height: 8000 };

const ONE_ROW_OVER = { width: 8000, height: 8001 };

describe('hasTooManyPixels', () => {
  it.each([
    ['PNG', pngHeader],
    ['baseline JPEG', jpegHeader],
    ['progressive JPEG', progressiveJpegHeader],
    ['JPEG with a thumbnail and tables', jpegHeaderAfterThumbnailAndTables],
    ['lossy WebP', lossyWebpHeader],
    ['lossless WebP', losslessWebpHeader],
    ['extended WebP', extendedWebpHeader]
  ])(
    'accepts a %s of 64 million pixels and refuses one pixel row more',
    async (_format, header) => {
      expect(await hasTooManyPixels(headerFile(header(AT_THE_LIMIT)))).toBe(
        false
      );
      expect(await hasTooManyPixels(headerFile(header(ONE_ROW_OVER)))).toBe(
        true
      );
    }
  );

  it.each([
    ['PNG', pngHeader],
    ['JPEG', jpegHeader],
    ['WebP', extendedWebpHeader]
  ])(
    'reads a %s by its bytes, whatever its type says',
    async (_format, header) => {
      for (const type of SCREENSHOT_TYPES)
        expect(
          await hasTooManyPixels(headerFile(header(ONE_ROW_OVER), type))
        ).toBe(true);
    }
  );

  it.each([
    ['an empty file', []],
    ['bytes of no known format', Array.from({ length: 1024 }, () => 0)],
    ['a PNG cut short', pngHeader(ONE_ROW_OVER).slice(0, 20)],
    ['a JPEG cut short', jpegHeader(ONE_ROW_OVER).slice(0, 24)],
    ['a WebP cut short', lossyWebpHeader(ONE_ROW_OVER).slice(0, 28)]
  ])('does not refuse %s', async (_name, header) => {
    expect(await hasTooManyPixels(headerFile(header))).toBe(false);
  });

  it('does not refuse a file that can no longer be read', async () => {
    const file = headerFile(pngHeader(ONE_ROW_OVER));
    vi.spyOn(file, 'arrayBuffer').mockRejectedValue(
      new DOMException('gone', 'NotReadableError')
    );

    expect(await hasTooManyPixels(file)).toBe(false);
  });
});
