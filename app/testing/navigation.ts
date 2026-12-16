import { expect, vi } from 'vitest';

export const COLD_PAGE_LOAD = 4000;

export const currentPath = () => useRouter().currentRoute.value.path;

export const reachPath = (path: string) =>
  vi.waitFor(() => expect(currentPath()).toBe(path), {
    timeout: COLD_PAGE_LOAD
  });
