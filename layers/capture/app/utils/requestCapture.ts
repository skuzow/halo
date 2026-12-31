import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import { CAPTURE_FAILURES } from '#layers/capture/shared/domain/capture';

const RETRY_DELAY = 10_000;

export type CaptureAnswer =
  | { kind: 'captured'; screenshot: Blob }
  | { kind: CaptureFailure }
  | { kind: 'dropped' };

const readFailure = async (response: Response): Promise<CaptureFailure> => {
  const { kind } = (await response.json()) as { kind?: unknown };

  return CAPTURE_FAILURES.find((failure) => failure === kind) ?? 'unopened';
};

const send = async (
  address: string,
  signal: AbortSignal
): Promise<CaptureAnswer> => {
  try {
    const response = await fetch('/api/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address }),
      signal
    });

    return response.ok
      ? { kind: 'captured', screenshot: await response.blob() }
      : { kind: await readFailure(response) };
  } catch {
    return { kind: 'unopened' };
  }
};

const askOnce = async (
  address: string,
  signal: AbortSignal
): Promise<CaptureAnswer> => {
  const answer = await send(address, signal);

  return signal.aborted ? { kind: 'dropped' } : answer;
};

const waitToRetry = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, RETRY_DELAY);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

export const requestCapture = async (
  address: string,
  {
    onBusy,
    onSecondTry,
    signal
  }: {
    onBusy: (wait: number) => void;
    onSecondTry: () => void;
    signal: AbortSignal;
  }
): Promise<CaptureAnswer> => {
  const first = await askOnce(address, signal);

  if (first.kind !== 'busy') return first;

  onBusy(RETRY_DELAY);
  await waitToRetry(signal);

  if (signal.aborted) return { kind: 'dropped' };

  onSecondTry();

  return askOnce(address, signal);
};
