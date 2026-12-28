import { flushPromises } from '@vue/test-utils';
import { vi } from 'vitest';
import {
  headerFile,
  pngHeader
} from '#layers/mockup/app/testing/screenshotHeader';

export const slowFile = (size = { width: 1440, height: 900 }) => {
  const file = headerFile(pngHeader(size));
  const bytes = file.arrayBuffer();
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.spyOn(file, 'arrayBuffer').mockReturnValue(held.then(() => bytes));

  return {
    file,
    finishReading: async () => {
      release();
      await new Promise((resolve) => setImmediate(resolve));
      await flushPromises();
    }
  };
};
