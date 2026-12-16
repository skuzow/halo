const DESKTOP_AT_2X = { width: 1440, height: 900, deviceScaleFactor: 2 };

const NAVIGATION_LIMIT = 15_000;

export type ScreenshotBrowser = {
  quickAction: (
    action: 'screenshot',
    options: BrowserRunScreenshotOptions
  ) => Promise<Response>;
};

export type CameraAnswer =
  { kind: 'captured'; png: Uint8Array } | { kind: 'busy' | 'unopened' };

const TOO_MANY_REQUESTS = 429;

export class BrowserRunCamera {
  constructor(private readonly browser: ScreenshotBrowser) {}

  async shoot(url: string): Promise<CameraAnswer> {
    const response = await this.browser.quickAction('screenshot', {
      url,
      viewport: DESKTOP_AT_2X,
      gotoOptions: { waitUntil: 'networkidle2', timeout: NAVIGATION_LIMIT },
      screenshotOptions: { type: 'png' },
      cacheTTL: 0
    });

    if (response.ok) {
      return {
        kind: 'captured',
        png: new Uint8Array(await response.arrayBuffer())
      };
    }

    return {
      kind: response.status === TOO_MANY_REQUESTS ? 'busy' : 'unopened'
    };
  }
}
