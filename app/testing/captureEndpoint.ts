import { registerEndpoint } from '@nuxt/test-utils/runtime';

const PNG = { 'content-type': 'image/png' };

type Answer = () => Response | Promise<Response>;

export const pngAnswer: Answer = () =>
  new Response('a screenshot', { headers: PNG });

export const busyAnswer: Answer = () =>
  Response.json({ kind: 'busy' }, { status: 503 });

let answer = pngAnswer;

let asked: unknown[] = [];

registerEndpoint('/api/capture', {
  method: 'POST',
  handler: async (event) => {
    asked.push(await event.web?.request?.json());

    return answer();
  }
});

export const askedCaptures = () => asked;

export const resetCaptures = () => {
  answer = pngAnswer;
  asked = [];
};

export const captureAnswers = (next: Answer) => {
  answer = next;
};

export const captureFailsAs = (kind: string, status: number) =>
  captureAnswers(() => Response.json({ kind }, { status }));

export const captureFinishesLater = (late: Answer = pngAnswer) => {
  let finish = () => {};
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  captureAnswers(async () => {
    await finished;

    return late();
  });

  return () => finish();
};
