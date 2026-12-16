import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import { useCaptureService } from '#layers/capture/server/useCaptureService';

const FAILURE_STATUS: Record<CaptureFailure, number> = {
  invalid: 400,
  busy: 503,
  unopened: 502
};

const readAddress = async (event: Parameters<typeof readBody>[0]) => {
  try {
    return (await readBody<{ address?: unknown } | null>(event))?.address;
  } catch {
    return undefined;
  }
};

export default defineEventHandler(async (event) => {
  const result = await useCaptureService(event).capture(
    await readAddress(event)
  );

  setResponseHeader(event, 'Cache-Control', 'no-store');

  if (result.kind !== 'captured') {
    console.error(`Capture failed: ${result.kind}`);
    setResponseStatus(event, FAILURE_STATUS[result.kind]);

    return { kind: result.kind };
  }

  setResponseHeader(event, 'Content-Type', 'image/png');

  return result.png;
});
