import type { H3Event } from 'h3';
import { CaptureService } from '#layers/capture/server/application/captureService';
import { BrowserRunCamera } from '#layers/capture/server/infrastructure/browserRunCamera';

export const useCaptureService = (event: H3Event) => {
  const { env } = event.context.cloudflare;

  return new CaptureService(new BrowserRunCamera(env.BROWSER as BrowserRun));
};
