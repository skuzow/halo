import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import type { ColourScheme } from '#layers/capture/shared/domain/colourScheme';
import { CAPTURE_FAILURES } from '#layers/capture/shared/domain/capture';

const RETRY_DELAY = 20_000;

type CaptureRequest = { address: string; colourScheme: ColourScheme };

export type CaptureAnswer =
  | { kind: 'captured'; screenshot: Blob }
  | { kind: CaptureFailure }
  | { kind: 'dropped' };

const readFailure = async (response: Response): Promise<CaptureFailure> => {
  const { kind } = (await response.json()) as { kind?: unknown };

  return CAPTURE_FAILURES.find((failure) => failure === kind) ?? 'unopened';
};

const send = async (
  request: CaptureRequest,
  signal: AbortSignal
): Promise<CaptureAnswer> => {
  try {
    const response = await fetch('/api/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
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
  request: CaptureRequest,
  signal: AbortSignal
): Promise<CaptureAnswer> => {
  const answer = await send(request, signal);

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
  request: CaptureRequest,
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
  const first = await askOnce(request, signal);

  if (first.kind !== 'busy') return first;

  onBusy(RETRY_DELAY);
  await waitToRetry(signal);

  if (signal.aborted) return { kind: 'dropped' };

  onSecondTry();

  return askOnce(request, signal);
};
