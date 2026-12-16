const DESKTOP_AT_2X = { width: 1440, height: 900, deviceScaleFactor: 2 };

const NAVIGATION_LIMIT = 15_000;

export type ScreenshotBrowser = {
  quickAction: (
    action: 'screenshot',
    options: BrowserRunScreenshotOptions
  ) => Promise<Response>;
};

export class BrowserRunCamera {
  constructor(private readonly browser: ScreenshotBrowser) {}

  async shoot(url: string) {
    const response = await this.browser.quickAction('screenshot', {
      url,
      viewport: DESKTOP_AT_2X,
      gotoOptions: { waitUntil: 'networkidle2', timeout: NAVIGATION_LIMIT },
      screenshotOptions: { type: 'png' },
      cacheTTL: 0
    });

    return response.ok
      ? new Uint8Array(await response.arrayBuffer())
      : undefined;
  }
}
