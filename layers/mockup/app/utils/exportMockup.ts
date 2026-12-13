import type { MockupPainting } from './paintMockup';
import { paintMockup } from './paintMockup';

export const EXPORT_TYPE = 'image/png';

const encode = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob(resolve, EXPORT_TYPE);
    } catch {
      resolve(null);
    }
  });

export const drawExport = async (painting: MockupPainting) => {
  const canvas = document.createElement('canvas');
  await paintMockup(canvas, painting);

  return encode(canvas);
};

export const saveFile = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
};

export const copyFile = async (png: Promise<Blob>) => {
  png.catch(() => {});

  try {
    await navigator.clipboard.write([
      new ClipboardItem({ [EXPORT_TYPE]: png })
    ]);
    return true;
  } catch {
    return false;
  }
};
