import { vi } from 'vitest';
import { settle } from './settle';

export const passTime = async (milliseconds: number) => {
  vi.advanceTimersByTime(milliseconds);
  await settle();
};
