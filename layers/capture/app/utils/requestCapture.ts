import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import { CAPTURE_FAILURES } from '#layers/capture/shared/domain/capture';

export type CaptureAnswer =
  { kind: 'captured'; screenshot: Blob } | { kind: CaptureFailure };

const readFailure = async (response: Response): Promise<CaptureFailure> => {
  const { kind } = (await response.json()) as { kind?: unknown };

  return CAPTURE_FAILURES.find((failure) => failure === kind) ?? 'unopened';
};

export const requestCapture = async (
  address: string
): Promise<CaptureAnswer> => {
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
