import type { H3Event } from 'h3';
import { CaptureService } from '#layers/capture/server/application/captureService';
import { devBrowser } from '#layers/capture/server/infrastructure/devBrowser';
import { BrowserRunCamera } from '#layers/capture/server/infrastructure/browserRunCamera';
import { VisitorLimiter } from '#layers/capture/server/infrastructure/visitorLimiter';

export const useCaptureService = (event: H3Event) => {
  const { env } = event.context.cloudflare;
  const browser = env.BROWSER as BrowserRun;

  return new CaptureService(
    new VisitorLimiter(env.CAPTURE_LIMIT as RateLimit),
    new BrowserRunCamera(import.meta.dev ? devBrowser(browser) : browser)
  );
};
