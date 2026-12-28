import { flushPromises } from '@vue/test-utils';

export const settle = async () => {
  await new Promise((resolve) => setImmediate(resolve));
  await flushPromises();
};
