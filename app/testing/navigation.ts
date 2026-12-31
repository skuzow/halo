import { expect, onTestFinished, vi } from 'vitest';
import { settle } from './settle';

export const COLD_PAGE_LOAD = 4000;

export const currentPath = () => useRouter().currentRoute.value.path;

export const reachPath = (path: string) =>
  vi.waitFor(() => expect(currentPath()).toBe(path), {
    timeout: COLD_PAGE_LOAD
  });

export const holdNavigation = () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const arrived = vi.fn();
  const stopHolding = useRouter().beforeEach(async () => {
    arrived();
    await held;
  });
  const ended = vi.fn();
  const stopWatching = useRouter().afterEach(() => ended());
  onTestFinished(() => {
    stopHolding();
    stopWatching();
  });

  return {
    arrived: (times = 1) =>
      vi.waitFor(() => expect(arrived).toHaveBeenCalledTimes(times)),
    release: async () => {
      release();
      await vi.waitFor(() =>
        expect(ended).toHaveBeenCalledTimes(arrived.mock.calls.length)
      );
      await settle();
    }
  };
};
