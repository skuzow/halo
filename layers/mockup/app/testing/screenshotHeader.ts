import type { PixelSize } from '#layers/mockup/shared/domain/pixelSize';

export const TOO_MANY_PIXELS: PixelSize = { width: 20000, height: 20000 };

const ascii = (text: string) => [...text].map((letter) => letter.charCodeAt(0));

const bigEndian = (value: number, bytes: number) =>
  Array.from(
    { length: bytes },
    (_, index) => Math.floor(value / 256 ** (bytes - 1 - index)) % 256
  );

export const pngHeader = ({ width, height }: PixelSize) => [
  0x89,
  ...ascii('PNG\r\n\x1a\n'),
  ...bigEndian(13, 4),
  ...ascii('IHDR'),
  ...bigEndian(width, 4),
  ...bigEndian(height, 4),
  8,
  2,
  0,
  0,
  0
];

const littleEndian = (value: number, bytes: number) =>
  bigEndian(value, bytes).reverse();

const jpegSegment = (marker: number, payload: number[]) => [
  0xff,
  marker,
  ...bigEndian(payload.length + 2, 2),
  ...payload
];

const jpegFrame = (marker: number, { width, height }: PixelSize) =>
  jpegSegment(marker, [
    8,
    ...bigEndian(height, 2),
    ...bigEndian(width, 2),
    3,
    ...[1, 0x22, 0],
    ...[2, 0x11, 1],
    ...[3, 0x11, 1]
  ]);

const BASELINE_FRAME = 0xc0;

const PROGRESSIVE_FRAME = 0xc2;

const HUFFMAN_TABLE = 0xc4;

const jpegStart = [
  0xff,
  0xd8,
  ...jpegSegment(0xe0, [...ascii('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0])
];

export const jpegHeader = (size: PixelSize) => [
  ...jpegStart,
  ...jpegFrame(BASELINE_FRAME, size)
];

export const progressiveJpegHeader = (size: PixelSize) => [
  ...jpegStart,
  ...jpegFrame(PROGRESSIVE_FRAME, size)
];

export const jpegHeaderAfterThumbnailAndTables = (size: PixelSize) => [
  ...jpegStart,
  ...jpegSegment(0xe1, [
    ...ascii('Exif\0\0'),
    ...jpegHeader({ width: 160, height: 120 }),
    ...Array.from({ length: 60_000 }, () => 0)
  ]),
  ...jpegSegment(HUFFMAN_TABLE, [0, ...Array.from({ length: 16 }, () => 0)]),
  0xff,
  0xff,
  ...jpegFrame(BASELINE_FRAME, size)
];

const webpFile = (chunk: string, payload: number[]) => [
  ...ascii('RIFF'),
  ...littleEndian(payload.length + 12, 4),
  ...ascii('WEBP'),
  ...ascii(chunk),
  ...littleEndian(payload.length, 4),
  ...payload
];

export const lossyWebpHeader = ({ width, height }: PixelSize) =>
  webpFile('VP8 ', [
    ...[0x10, 0x02, 0x00],
    ...[0x9d, 0x01, 0x2a],
    ...littleEndian(width, 2),
    ...littleEndian(height, 2)
  ]);

export const losslessWebpHeader = ({ width, height }: PixelSize) =>
  webpFile('VP8L', [
    0x2f,
    ...littleEndian(width - 1 + (height - 1) * 2 ** 14 + 2 ** 28, 4),
    0
  ]);

export const extendedWebpHeader = ({ width, height }: PixelSize) =>
  webpFile('VP8X', [
    ...[0x10, 0, 0, 0],
    ...littleEndian(width - 1, 3),
    ...littleEndian(height - 1, 3)
  ]);

export const headerFile = (header: number[], type = 'image/png') =>
  new File([new Uint8Array(header)], 'landing.png', { type });
