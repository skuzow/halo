import { vi } from 'vitest';
import type { ShotReading } from '#layers/mockup/app/utils/readShot';

export const PALETTE = ['#0a0a0b', '#2a7d94', '#45d1f2', '#13404f'];

export const SHOT_SIZE = { width: 1440, height: 900 };

export const shotReading = (palette = PALETTE): ShotReading => ({
  kind: 'shot',
  image: { close: vi.fn() } as unknown as ImageBitmap,
  ...SHOT_SIZE,
  palette
});
