import type { CanvasName, Size } from './look';
import { CANVAS_SIZES } from './look';

export type ExportScale = 1 | 2 | 3;

export const EXPORT_SCALES: ExportScale[] = [1, 2, 3];

export const DEFAULT_EXPORT_SCALE: ExportScale = 2;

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

export const exportFileName = (sourceName: string, { width, height }: Size) =>
  `halo-${sourceSlug(sourceName)}-${width}x${height}.png`;
