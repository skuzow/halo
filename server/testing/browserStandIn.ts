import { WorkerEntrypoint } from 'cloudflare:workers';

export type BrowserAnswer = 'image' | 'rateLimited' | 'cannotOpen' | 'breaks';

type ScreenshotOptions = Extract<BrowserRunScreenshotOptions, { url: string }>;

export type BrowserRequest = { action: string; options: ScreenshotOptions };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const refusal = (status: number, code: number, message: string) =>
  Response.json({ success: false, errors: [{ code, message }] }, { status });

const ANSWERS: Record<BrowserAnswer, (address: string) => Response> = {
  image: () =>
    new Response(new Uint8Array(PNG_SIGNATURE), {
      headers: { 'content-type': 'image/png' }
    }),
  rateLimited: () => refusal(429, 2001, 'Rate limit exceeded'),
  cannotOpen: (address) =>
    refusal(422, 5006, `net::ERR_NAME_NOT_RESOLVED at ${address}`),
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
