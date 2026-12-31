import type { Browser } from '@cloudflare/puppeteer';
import { launch } from '@cloudflare/puppeteer';
import type { ColourScheme } from '#layers/capture/shared/domain/colourScheme';

const DESKTOP_AT_2X = { width: 1440, height: 900, deviceScaleFactor: 2 };

const NAVIGATION_LIMIT = 15_000;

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

export class BrowserRunCamera {
  constructor(private readonly browserRun: Pick<BrowserRun, 'fetch'>) {}

  async shoot(url: string, colourScheme: ColourScheme): Promise<CameraAnswer> {
    let browser: Browser;

    try {
      browser = await launch({
        fetch: (input, init) => this.browserRun.fetch(input, init)
      });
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
    } finally {
      await browser.close();
    }
  }
}
