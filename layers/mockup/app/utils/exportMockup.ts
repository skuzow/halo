import type { MockupPainting } from './paintMockup';
import type { ExportFormat } from '#layers/mockup/shared/domain/exportFile';
import {
  EXPORT_FORMATS,
  exportBackground
} from '#layers/mockup/shared/domain/exportFile';
import { paintMockup } from './paintMockup';

const encode = (canvas: HTMLCanvasElement, format: ExportFormat) =>
  new Promise<Blob | null>((resolve) => {
    const { type, quality } = EXPORT_FORMATS[format];
    try {
      if (quality === undefined) canvas.toBlob(resolve, type);
      else canvas.toBlob(resolve, type, quality);
    } catch {
      resolve(null);
    }
  });

export const drawExport = async (
  painting: MockupPainting,
  format: ExportFormat
) => {
  const canvas = document.createElement('canvas');
  const background = exportBackground(format, painting.look.style);
  const isPainted = await paintMockup(
    canvas,
    background ? { ...painting, background } : painting
  ).catch(() => false);

  return isPainted ? encode(canvas, format) : null;
};

export const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
};

export const copyToClipboard = async (png: Promise<Blob>) => {
  png.catch(() => {});

  try {
    await navigator.clipboard.write([
      new ClipboardItem({ [EXPORT_FORMATS.png.type]: png })
    ]);
    return true;
  } catch {
    return false;
  }
};
