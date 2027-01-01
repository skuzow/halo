import { expect, vi } from 'vitest';
import { busyAnswer, captureAnswers } from './captureEndpoint';
import { formStatus, submitAddress } from './createForm';

export const startBusyRetry = async (
  address = 'vuejs.org',
  {
    formLabel,
    message = 'Halo is busy. Trying again in about 20 seconds…'
  }: { formLabel?: string; message?: string } = {}
) => {
  captureAnswers(busyAnswer);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await submitAddress(address, formLabel);
  await vi.waitFor(() => expect(formStatus(formLabel).text()).toBe(message));
};
