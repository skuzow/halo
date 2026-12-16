import { fileURLToPath } from 'node:url';
import { inject } from 'vitest';
import { createTestHarness } from 'wrangler';
import type { BrowserAnswer, BrowserRequest } from './browserStandIn';

type Browser = {
  answerWith: (answer: BrowserAnswer) => Promise<void>;
  requests: () => Promise<BrowserRequest[]>;
};

const BROWSER_WORKER = 'browser-stand-in';

export const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export const startServer = async () => {
  const harness = createTestHarness({
    workers: [
      {
        configPath: inject('serverConfigPath'),
        bindingOverrides: { BROWSER: BROWSER_WORKER }
      },
      {
        config: {
          name: BROWSER_WORKER,
          main: fileURLToPath(new URL('browserStandIn.ts', import.meta.url)),
          compatibility_date: '2026-10-23'
        }
      }
    ]
  });

  await harness.listen();

  const browser = (await harness
    .getWorker(BROWSER_WORKER)
    .getExport()) as unknown as Browser;

  return {
    browser,
    post: (path: string, body: string) =>
      harness.fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body
      }),
    logs: () => harness.getLogs().map(({ message }) => message),
    clearLogs: () => harness.clearLogs(),
    close: () => harness.close()
  };
};
