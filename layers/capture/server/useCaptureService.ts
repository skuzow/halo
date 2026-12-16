import type { H3Event } from 'h3';
import { CaptureService } from '#layers/capture/server/application/captureService';
import { devBrowser } from '#layers/capture/server/infrastructure/devBrowser';
import { BrowserRunCamera } from '#layers/capture/server/infrastructure/browserRunCamera';

export const useCaptureService = (event: H3Event) => {
  const browser = event.context.cloudflare.env.BROWSER as BrowserRun;

  return new CaptureService(
    new BrowserRunCamera(import.meta.dev ? devBrowser(browser) : browser)
  );
};
