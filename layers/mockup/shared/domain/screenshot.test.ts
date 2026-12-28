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
import { SCREENSHOT_TYPES, checkPixels } from './screenshot';

const AT_THE_LIMIT = { width: 8000, height: 8000 };

const ONE_ROW_OVER = { width: 8000, height: 8001 };

const check = (file: File) => checkPixels({ kind: 'upload', file });

describe('checkPixels', () => {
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
      const accepted = headerFile(header(AT_THE_LIMIT));

      expect(await check(accepted)).toEqual({ kind: 'upload', file: accepted });
      expect(await check(headerFile(header(ONE_ROW_OVER)))).toEqual({
        kind: 'tooManyPixels'
      });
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
        expect(await check(headerFile(header(ONE_ROW_OVER), type))).toEqual({
          kind: 'tooManyPixels'
        });
    }
  );

  it.each([
    ['an empty file', []],
    ['bytes of no known format', Array.from({ length: 1024 }, () => 0)],
    ['a PNG cut short', pngHeader(ONE_ROW_OVER).slice(0, 20)],
    ['a JPEG cut short', jpegHeader(ONE_ROW_OVER).slice(0, 24)],
    ['a WebP cut short', lossyWebpHeader(ONE_ROW_OVER).slice(0, 28)]
  ])('does not refuse %s', async (_name, header) => {
    const file = headerFile(header);

    expect(await check(file)).toEqual({ kind: 'upload', file });
  });

  it('does not refuse a file that can no longer be read', async () => {
    const file = headerFile(pngHeader(ONE_ROW_OVER));
    vi.spyOn(file, 'arrayBuffer').mockRejectedValue(
      new DOMException('gone', 'NotReadableError')
    );

    expect(await check(file)).toEqual({ kind: 'upload', file });
  });
});
