import type { CanvasName, Size, Style } from './look';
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

export const DEFAULT_EXPORT_SCALE: ExportScale = 1;

export const exportSize = (canvas: CanvasName, scale: ExportScale): Size => ({
  width: CANVAS_SIZES[canvas].width * scale,
  height: CANVAS_SIZES[canvas].height * scale
});

const FALLBACK_SLUG = 'mockup';

const sourceSlug = (sourceName: string) =>
  sourceName
    .replace(/\.[^.]*$/, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '') || FALLBACK_SLUG;

export const exportFileName = (
  sourceName: string,
  { width, height }: Size,
  format: ExportFormat
) =>
  `halo-${sourceSlug(sourceName)}-${width}x${height}.${EXPORT_FORMATS[format].extension}`;
