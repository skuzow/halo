import type { MockupPainting } from '#layers/mockup/app/utils/paintMockup';
import { paintMockup } from '#layers/mockup/app/utils/paintMockup';

const encodePng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The canvas could not be encoded as a PNG'));
    }, 'image/png');
  });

const offerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // why: Safari cancels a download whose object URL is revoked in the same task as the click.
  setTimeout(() => URL.revokeObjectURL(url));
};

export const exportMockupPng = async (
  painting: MockupPainting,
  filename: string
) => {
  const canvas = document.createElement('canvas');
  if (!(await paintMockup(canvas, painting)))
    throw new Error('The Mockup was not painted');

  offerDownload(await encodePng(canvas), filename);
};
