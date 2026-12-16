import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import { CAPTURE_FAILURES } from '#layers/capture/shared/domain/capture';

const RETRY_DELAY = 10_000;

export type CaptureAnswer =
  { kind: 'captured'; screenshot: Blob } | { kind: CaptureFailure };

const readFailure = async (response: Response): Promise<CaptureFailure> => {
  const { kind } = (await response.json()) as { kind?: unknown };

  return CAPTURE_FAILURES.find((failure) => failure === kind) ?? 'unopened';
};

const askOnce = async (address: string): Promise<CaptureAnswer> => {
  try {
    const response = await fetch('/api/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address })
    });

    return response.ok
      ? { kind: 'captured', screenshot: await response.blob() }
      : { kind: await readFailure(response) };
  } catch {
    return { kind: 'unopened' };
  }
};

const waitToRetry = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, RETRY_DELAY);
  });

export const requestCapture = async (
  address: string,
  { onRetry }: { onRetry: () => void }
): Promise<CaptureAnswer> => {
  const first = await askOnce(address);

  if (first.kind !== 'busy') return first;

  onRetry();
  await waitToRetry();

  return askOnce(address);
};
