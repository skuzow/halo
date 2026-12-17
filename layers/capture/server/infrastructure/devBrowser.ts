type Screenshot = (
  action: 'screenshot',
  options: BrowserRunScreenshotOptions,
  forcesAsyncCall: Blob
) => Promise<Response>;

// why: in `pnpm dev`, Miniflare's binding proxy blocks the Node process until a call without a Blob ends, and that same process has to run the local Chrome, so the call would never end
export const devBrowser = (browser: BrowserRun) => ({
  quickAction: (action: 'screenshot', options: BrowserRunScreenshotOptions) =>
    (browser.quickAction as Screenshot)(action, options, new Blob())
});
