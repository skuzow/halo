import type { Browser } from '@cloudflare/puppeteer';
import { acquire, connect } from '@cloudflare/puppeteer';
import type { ColourScheme } from '#layers/capture/shared/domain/colourScheme';

const DESKTOP_AT_2X = { width: 1440, height: 900, deviceScaleFactor: 2 };

const NAVIGATION_LIMIT = 15_000;

const SESSION_LIMIT = 25_000;

const sessionPath = (sessionId: string) =>
  `https://browser-run/v1/devtools/browser/${sessionId}`;

const BROWSER_RUN_LIMIT = 'code: 429';

export type CameraAnswer =
  { kind: 'captured'; png: Uint8Array } | { kind: 'busy' | 'unopened' };

const isBrowserRunLimit = (error: unknown) =>
  error instanceof Error && error.message.includes(BROWSER_RUN_LIMIT);

const takeScreenshot = async (
  browser: Browser,
  url: string,
  colourScheme: ColourScheme
) => {
  const page = await browser.newPage();
  await page.setViewport(DESKTOP_AT_2X);
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: colourScheme }
  ]);
  await page.goto(url, {
    waitUntil: 'networkidle2',
    timeout: NAVIGATION_LIMIT
  });

  return page.screenshot({ type: 'png' });
};

const unopenedAt = (timeLimit: AbortSignal) =>
  new Promise<CameraAnswer>((resolve) => {
    timeLimit.addEventListener('abort', () => resolve({ kind: 'unopened' }));
  });

export class BrowserRunCamera {
  private readonly endpoint: Pick<BrowserRun, 'fetch'>;

  constructor(
    browserRun: Pick<BrowserRun, 'fetch'>,
    private readonly keepAlive: (work: Promise<unknown>) => void
  ) {
    this.endpoint = {
      fetch: (input, init) => browserRun.fetch(input, init)
    };
  }

  shoot(url: string, colourScheme: ColourScheme): Promise<CameraAnswer> {
    const timeLimit = AbortSignal.timeout(SESSION_LIMIT);
    const acquiring = acquire(this.endpoint);
    const answering = Promise.race([
      this.shootIn(acquiring, url, colourScheme, timeLimit),
      unopenedAt(timeLimit)
    ]);

    this.keepAlive(answering.then(() => this.close(acquiring)));

    return answering;
  }

  private async shootIn(
    acquiring: ReturnType<typeof acquire>,
    url: string,
    colourScheme: ColourScheme,
    timeLimit: AbortSignal
  ): Promise<CameraAnswer> {
    let browser: Browser;

    try {
      const { sessionId } = await acquiring;
      timeLimit.throwIfAborted();
      browser = await connect(this.endpoint, sessionId);
    } catch (error) {
      return { kind: isBrowserRunLimit(error) ? 'busy' : 'unopened' };
    }

    try {
      return {
        kind: 'captured',
        png: await takeScreenshot(browser, url, colourScheme)
      };
    } catch {
      return { kind: 'unopened' };
    }
  }

  private async close(acquiring: ReturnType<typeof acquire>) {
    try {
      const { sessionId } = await acquiring;
      await this.endpoint.fetch(sessionPath(sessionId), { method: 'DELETE' });
    } catch {
      return;
    }
  }
}
