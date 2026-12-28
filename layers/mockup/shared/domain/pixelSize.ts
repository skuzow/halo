export type PixelSize = { width: number; height: number };

const PNG_SIGNATURE = '\x89PNG\r\n\x1a\n';

const textAt = (header: DataView, offset: number, length: number) =>
  String.fromCharCode(
    ...Array.from({ length }, (_, index) => header.getUint8(offset + index))
  );

const readPngSize = (header: DataView): PixelSize | undefined => {
  if (textAt(header, 0, 8) !== PNG_SIGNATURE) return undefined;
  if (textAt(header, 12, 4) !== 'IHDR') return undefined;

  return { width: header.getUint32(16), height: header.getUint32(20) };
};

const JPEG_START_OF_IMAGE = 0xffd8;

const JPEG_START_OF_SCAN = 0xda;

const JPEG_MARKERS_WITHOUT_LENGTH = [
  0x00, 0x01, 0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7
];

const JPEG_FRAMES = [
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf
];

const nextJpegMarker = (header: DataView, from: number) => {
  let offset = from;
  while (header.getUint8(offset) !== 0xff) offset += 1;
  while (header.getUint8(offset) === 0xff) offset += 1;

  return offset;
};

const readJpegSize = (header: DataView): PixelSize | undefined => {
  if (header.getUint16(0) !== JPEG_START_OF_IMAGE) return undefined;

  let offset = nextJpegMarker(header, 2);
  let marker = header.getUint8(offset);

  while (!JPEG_FRAMES.includes(marker)) {
    if (marker === JPEG_START_OF_SCAN) return undefined;

    const segmentLength = JPEG_MARKERS_WITHOUT_LENGTH.includes(marker)
      ? 0
      : header.getUint16(offset + 1);
    offset = nextJpegMarker(header, offset + 1 + segmentLength);
    marker = header.getUint8(offset);
  }

  return {
    width: header.getUint16(offset + 6),
    height: header.getUint16(offset + 4)
  };
};

const LOSSY_START_CODE = '\x9d\x01\x2a';

const LOSSLESS_SIGNATURE = 0x2f;

const FOURTEEN_BITS = 0x3fff;

const getUint24LittleEndian = (header: DataView, offset: number) =>
  header.getUint16(offset, true) + header.getUint8(offset + 2) * 0x10000;

const readLossyWebpSize = (header: DataView): PixelSize | undefined => {
  if (textAt(header, 23, 3) !== LOSSY_START_CODE) return undefined;

  return {
    width: header.getUint16(26, true) & FOURTEEN_BITS,
    height: header.getUint16(28, true) & FOURTEEN_BITS
  };
};

const readLosslessWebpSize = (header: DataView): PixelSize | undefined => {
  if (header.getUint8(20) !== LOSSLESS_SIGNATURE) return undefined;

  const packed = header.getUint32(21, true);

  return {
    width: (packed & FOURTEEN_BITS) + 1,
    height: ((packed >>> 14) & FOURTEEN_BITS) + 1
  };
};

const readExtendedWebpSize = (header: DataView): PixelSize => ({
  width: getUint24LittleEndian(header, 24) + 1,
  height: getUint24LittleEndian(header, 27) + 1
});

const readWebpSize = (header: DataView): PixelSize | undefined => {
  if (textAt(header, 0, 4) !== 'RIFF' || textAt(header, 8, 4) !== 'WEBP')
    return undefined;

  switch (textAt(header, 12, 4)) {
    case 'VP8 ':
      return readLossyWebpSize(header);
    case 'VP8L':
      return readLosslessWebpSize(header);
    case 'VP8X':
      return readExtendedWebpSize(header);
    default:
      return undefined;
  }
};

export const readPixelSize = (bytes: ArrayBuffer): PixelSize | undefined => {
  const header = new DataView(bytes);

  return readPngSize(header) ?? readJpegSize(header) ?? readWebpSize(header);
};
