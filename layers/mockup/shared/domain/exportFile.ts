import type { CanvasName, Size, Style } from './look';
import type { NamedSource } from './source';
import { CANVAS_SIZES } from './look';

const LOSSY_QUALITY = 0.92;

type ExportFormatRules = {
  label: string;
  type: string;
  extension: string;
  quality?: number;
  keepsTransparency: boolean;
  otherTypeRefusal?: 'cannotMakeWebp';
};

const FORMATS = {
  png: {
    label: 'PNG',
    type: 'image/png',
    extension: 'png',
    keepsTransparency: true
  },
  jpeg: {
    label: 'JPEG',
    type: 'image/jpeg',
    extension: 'jpg',
    quality: LOSSY_QUALITY,
    keepsTransparency: false
  },
  webp: {
    label: 'WebP',
    type: 'image/webp',
    extension: 'webp',
    quality: LOSSY_QUALITY,
    keepsTransparency: true,
    otherTypeRefusal: 'cannotMakeWebp'
  }
} satisfies Record<string, ExportFormatRules>;

export type ExportFormat = keyof typeof FORMATS;

export const EXPORT_FORMATS: Record<ExportFormat, ExportFormatRules> = FORMATS;

export const EXPORT_FORMAT_NAMES = Object.keys(FORMATS) as ExportFormat[];

const OPAQUE_BACKGROUND = '#ffffff';

export const exportBackground = (format: ExportFormat, style: Style) =>
  style === 'none' && !EXPORT_FORMATS[format].keepsTransparency
    ? OPAQUE_BACKGROUND
    : undefined;

export const DEFAULT_EXPORT_FORMAT: ExportFormat = 'png';

export type ExportScale = 1 | 2 | 3;

export const EXPORT_SCALES: ExportScale[] = [1, 2, 3];

export const DEFAULT_EXPORT_SCALE: ExportScale = 2;

export const exportSize = (canvas: CanvasName, scale: ExportScale): Size => ({
  width: CANVAS_SIZES[canvas].width * scale,
  height: CANVAS_SIZES[canvas].height * scale
});

const FALLBACK_SLUG = 'mockup';

const withoutExtension = (fileName: string) => fileName.replace(/\.[^.]*$/, '');

const withoutAccents = (address: string) =>
  address.normalize('NFD').replaceAll(/\p{M}/gu, '');

const hostAndPort = (address: string) => address.replace(/[/?#].*/s, '');

const NON_LATIN_LETTER = /(?!\p{Script=Latin})\p{L}/u;

const captureSlugText = (address: string) => {
  const host = hostAndPort(address);

  return NON_LATIN_LETTER.test(host) ? FALLBACK_SLUG : withoutAccents(host);
};

const sourceSlug = ({ kind, name }: NamedSource) =>
  (kind === 'upload' ? withoutExtension(name) : captureSlugText(name))
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '') || FALLBACK_SLUG;

export const exportFileName = (
  source: NamedSource,
  { width, height }: Size,
  format: ExportFormat
) =>
  `halo-${sourceSlug(source)}-${width}x${height}.${EXPORT_FORMATS[format].extension}`;
