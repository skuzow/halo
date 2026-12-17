import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';
import { PNG_SIGNATURE } from '~~/server/testing/pngSignature';
import { startServer } from '~~/server/testing/startServer';

let server: Awaited<ReturnType<typeof startServer>>;

let visitors = 0;

const newVisitor = () => `203.0.113.${(visitors += 1)}`;

const capture = (address: unknown, ip = newVisitor()) =>
  server.post('/api/capture', JSON.stringify({ address }), {
    'cf-connecting-ip': ip
  });

const ADDRESS_AS_JSON = JSON.stringify({ address: 'vuejs.org' });

const submitFromAnotherSite = (
  mediaType: string,
  body: string,
  ip = newVisitor()
) =>
  server.post('/api/capture', body, {
    'cf-connecting-ip': ip,
    'content-type': mediaType
  });

const captureWithoutIp = async () =>
  (
    await server.postWithoutIp(
      '/api/capture',
      JSON.stringify({ address: 'vuejs.org' })
    )
  ).status;

const MINUTE = 60_000;

const LIMIT_TEST_TIMEOUT = 15_000;

const currentMinute = () => Math.floor(Date.now() / MINUTE);

// why: Miniflare starts counting again at every full minute, so requests on both sides of one do not add up
const withinOneMinute = async <T>(sendRequests: () => Promise<T>) => {
  const minute = currentMinute();
  const answers = await sendRequests();

  if (currentMinute() === minute) return answers;

  await server.close();
  server = await startServer();

  return sendRequests();
};

const fourTimes = async (request: () => Promise<number>) => [
  await request(),
  await request(),
  await request(),
  await request()
];

const captureFourTimes = (ip: string) =>
  fourTimes(async () => (await capture('vuejs.org', ip)).status);

describe('capture route', () => {
  beforeAll(async () => {
    server = await startServer();
  });

  beforeEach(async () => {
    await server.browser.answerWith('image');
    server.clearLogs();
  });

  afterAll(() => server.close());

  it('answers with the PNG and lets nothing store it', async () => {
    const response = await capture('vuejs.org/guide');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(
      PNG_SIGNATURE
    );
  });

  it('asks for a desktop screen at 2×, a settled page, 15 seconds at most and no cached output', async () => {
    await capture('vuejs.org/guide');

    expect(await server.browser.requests()).toEqual([
      {
        action: 'screenshot',
        options: {
          url: 'https://vuejs.org/guide',
          viewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
          gotoOptions: { waitUntil: 'networkidle2', timeout: 15_000 },
          screenshotOptions: { type: 'png' },
          cacheTTL: 0
        }
      }
    ]);
  });

  it.each([
    ['an IP address', JSON.stringify({ address: '192.168.1.1' })],
    ['a local name', JSON.stringify({ address: 'printer.local' })],
    ['credentials', JSON.stringify({ address: 'https://me:pw@vuejs.org' })],
    ['another scheme', JSON.stringify({ address: 'file:///etc/passwd' })],
    ['an empty address', JSON.stringify({ address: '' })],
    ['an address that is not text', JSON.stringify({ address: ['vuejs.org'] })],
    ['no address', '{}'],
    ['no object', 'null'],
    ['broken JSON', '{"address":']
  ])('refuses %s and never reaches the browser', async (_name, body) => {
    const response = await server.post('/api/capture', body, {
      'cf-connecting-ip': newVisitor()
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ kind: 'invalid' });
    expect(await server.browser.requests()).toEqual([]);
  });

  it.each([
    ['application/x-www-form-urlencoded', 'address=vuejs.org'],
    ['text/plain', ADDRESS_AS_JSON],
    ['text/plain; charset=application/json', ADDRESS_AS_JSON],
    ['', ADDRESS_AS_JSON]
  ])(
    'refuses a body another site can send without asking, as "%s"',
    async (mediaType, body) => {
      const response = await submitFromAnotherSite(mediaType, body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ kind: 'invalid' });
      expect(await server.browser.requests()).toEqual([]);
    }
  );

  it('reads JSON that names its charset', async () => {
    const response = await server.post('/api/capture', ADDRESS_AS_JSON, {
      'cf-connecting-ip': newVisitor(),
      'content-type': 'Application/JSON; charset=utf-8'
    });

    expect(response.status).toBe(200);
  });

  it('answers busy when the browser is rate limited', async () => {
    await server.browser.answerWith('rateLimited');

    const response = await capture('vuejs.org');

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ kind: 'busy' });
  });

  it.each(['cannotOpen', 'breaks'] as const)(
    'answers unopened when the browser answers %s',
    async (answer) => {
      await server.browser.answerWith(answer);

      const response = await capture('vuejs.org');

      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({ kind: 'unopened' });
    }
  );

  it.each([
    ['cannotOpen', 'secret-page.example/plans', 'unopened'],
    ['breaks', 'secret-page.example/plans', 'unopened'],
    ['rateLimited', 'secret-page.example/plans', 'busy'],
    ['image', 'https://me:pw@secret-page.example', 'invalid']
  ] as const)(
    'logs a Capture that failed with %s by kind only',
    async (answer, address, kind) => {
      await server.browser.answerWith(answer);

      await capture(address);

      await vi.waitFor(() =>
        expect(server.logs()).toEqual([`Capture failed: ${kind}`])
      );
    }
  );

  it(
    'refuses the fifth request in a minute from one IP address, not from another',
    async () => {
      const { allowed, fifth, askedOfBrowser, other } = await withinOneMinute(
        async () => {
          const ip = newVisitor();
          const allowed = await captureFourTimes(ip);
          await server.browser.answerWith('image');

          return {
            allowed,
            fifth: await capture('vuejs.org', ip),
            askedOfBrowser: await server.browser.requests(),
            other: await capture('vuejs.org')
          };
        }
      );

      expect(allowed).toEqual([200, 200, 200, 200]);
      expect(fifth.status).toBe(429);
      expect(fifth.headers.get('cache-control')).toBe('no-store');
      expect(await fifth.json()).toEqual({ kind: 'tooMany' });
      expect(askedOfBrowser).toEqual([]);
      expect(other.status).toBe(200);
    },
    LIMIT_TEST_TIMEOUT
  );

  it(
    "does not count a refused address or another site's form toward the limit",
    async () => {
      const allowed = await withinOneMinute(async () => {
        const ip = newVisitor();
        await capture('printer.local', ip);
        await submitFromAnotherSite(
          'application/x-www-form-urlencoded',
          'address=vuejs.org',
          ip
        );

        return captureFourTimes(ip);
      });

      expect(allowed).toEqual([200, 200, 200, 200]);
    },
    LIMIT_TEST_TIMEOUT
  );

  it(
    'gives requests without a connecting IP address one limit to share',
    async () => {
      const { allowed, fifth } = await withinOneMinute(async () => ({
        allowed: await fourTimes(captureWithoutIp),
        fifth: await captureWithoutIp()
      }));

      expect(allowed).toEqual([200, 200, 200, 200]);
      expect(fifth).toBe(429);
    },
    LIMIT_TEST_TIMEOUT
  );

  it(
    'logs a request over the limit by kind only',
    async () => {
      await withinOneMinute(async () => {
        const ip = newVisitor();
        await captureFourTimes(ip);
        await capture('secret-page.example/plans', ip);
      });

      await vi.waitFor(() =>
        expect(server.logs()).toEqual(['Capture failed: tooMany'])
      );
    },
    LIMIT_TEST_TIMEOUT
  );
});

describe('capture route with a broken limiter', () => {
  let brokenServer: Awaited<ReturnType<typeof startServer>>;

  beforeAll(async () => {
    brokenServer = await startServer({ brokenBindings: ['CAPTURE_LIMIT'] });
  });

  afterAll(() => brokenServer.close());

  it('answers unopened and spends no browser time', async () => {
    const response = await brokenServer.post(
      '/api/capture',
      JSON.stringify({ address: 'vuejs.org' }),
      { 'cf-connecting-ip': newVisitor() }
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ kind: 'unopened' });
    expect(await brokenServer.browser.requests()).toEqual([]);
    await vi.waitFor(() =>
      expect(brokenServer.logs()).toEqual(['Capture failed: unopened'])
    );
  });
});
