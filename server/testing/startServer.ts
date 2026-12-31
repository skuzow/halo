import { fileURLToPath } from 'node:url';
import { inject } from 'vitest';
import { createTestHarness } from 'wrangler';
import type { BrowserAnswer } from './browserStandIn';
import type { BrowserSession } from './devToolsConversation';

type Browser = {
  answerWith: (answer: BrowserAnswer) => Promise<void>;
  sessions: () => Promise<BrowserSession[]>;
};

const BROWSER_WORKER = 'browser-stand-in';

const METHODLESS_WORKER = 'methodless';

export const startServer = async ({
  brokenBindings = []
}: { brokenBindings?: string[] } = {}) => {
  const compatibilityDate = inject('compatibilityDate');

  const harness = createTestHarness({
    workers: [
      {
        configPath: inject('serverConfigPath'),
        bindingOverrides: {
          BROWSER: BROWSER_WORKER,
          ...Object.fromEntries(
            brokenBindings.map((binding) => [binding, METHODLESS_WORKER])
          )
        }
      },
      {
        config: {
          name: BROWSER_WORKER,
          main: fileURLToPath(new URL('browserStandIn.ts', import.meta.url)),
          compatibility_date: compatibilityDate
        }
      },
      {
        config: {
          name: METHODLESS_WORKER,
          main: fileURLToPath(new URL('methodlessWorker.ts', import.meta.url)),
          compatibility_date: compatibilityDate
        }
      }
    ]
  });

  await harness.listen();

  const browser = (await harness
    .getWorker(BROWSER_WORKER)
    .getExport()) as unknown as Browser;

  const halo = (await harness.getWorker().getExport()) as unknown as Fetcher;

  return {
    browser,
    post: (path: string, body: string, headers: Record<string, string> = {}) =>
      harness.fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body
      }),
    // why: Miniflare adds a connecting IP address to every request it receives over HTTP, so only a direct call arrives without one
    postWithoutIp: (path: string, body: string) =>
      halo.fetch(`https://halo.test${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body
      }),
    logs: () => harness.getLogs().map(({ message }) => message),
    clearLogs: () => harness.clearLogs(),
    close: () => harness.close()
  };
};
