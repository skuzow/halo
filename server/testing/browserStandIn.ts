import { WorkerEntrypoint } from 'cloudflare:workers';

export type BrowserAnswer = 'image' | 'rateLimited' | 'cannotOpen' | 'breaks';

type ScreenshotOptions = Extract<BrowserRunScreenshotOptions, { url: string }>;

export type BrowserRequest = { action: string; options: ScreenshotOptions };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const refusal = (
  status: number,
  error: { code: number; message: string; detail?: string }
) => Response.json({ success: false, errors: [error] }, { status });

const ANSWERS: Record<BrowserAnswer, (address: string) => Response> = {
  image: () =>
    new Response(new Uint8Array(PNG_SIGNATURE), {
      headers: { 'content-type': 'image/png' }
    }),
  rateLimited: () =>
    refusal(429, { code: 2001, message: 'Rate limit exceeded' }),
  cannotOpen: () =>
    refusal(422, {
      code: 5006,
      message: 'Network connection closed.',
      detail: 'Can also happen due to failure to resolve DNS.'
    }),
  breaks: (address) => {
    throw new Error(`The browser broke at ${address}`);
  }
};

let answer: BrowserAnswer = 'image';

let requests: BrowserRequest[] = [];

export default class BrowserStandIn extends WorkerEntrypoint {
  answerWith(next: BrowserAnswer) {
    answer = next;
    requests = [];
  }

  requests() {
    return requests;
  }

  quickAction(action: string, options: ScreenshotOptions) {
    requests.push({ action, options });

    return ANSWERS[answer](options.url);
  }
}
