import type { H3Event } from 'h3';
import type { CaptureFailure } from '#layers/capture/shared/domain/capture';
import { useCaptureService } from '#layers/capture/server/useCaptureService';

const FAILURE_STATUS: Record<CaptureFailure, number> = {
  invalid: 400,
  tooMany: 429,
  busy: 503,
  unopened: 502
};

const UNKNOWN_VISITOR = 'unknown';

const isSentAsJson = (event: H3Event) =>
  getRequestHeader(event, 'content-type')
    ?.split(';')[0]
    ?.trim()
    .toLowerCase() === 'application/json';

const readAddress = async (event: H3Event) => {
  if (!isSentAsJson(event)) return undefined;

  try {
    return (await readBody<{ address?: unknown } | null>(event))?.address;
  } catch {
    return undefined;
  }
};

export default defineEventHandler(async (event) => {
  const result = await useCaptureService(event).capture(
    await readAddress(event),
    getRequestHeader(event, 'cf-connecting-ip') ?? UNKNOWN_VISITOR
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
