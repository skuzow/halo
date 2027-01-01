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

const captureIn = (colourScheme: unknown, ip = newVisitor()) =>
  server.post(
    '/api/capture',
    JSON.stringify({ address: 'vuejs.org/guide', colourScheme }),
    { 'cf-connecting-ip': ip }
  );

const ADDRESS_AS_JSON = JSON.stringify({ address: 'vuejs.org' });

const DARK_REQUEST_AS_JSON = JSON.stringify({
  address: 'vuejs.org',
  colourScheme: 'dark'
});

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

const NAVIGATION_TEST_TIMEOUT = 25_000;

const CAPTURE_LIMIT = 25_000;

const CAPTURE_LIMIT_TEST_TIMEOUT = 45_000;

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

const expectOnlySession = (expected: object, timeout = 1_000) =>
  vi.waitFor(
    async () =>
      expect(await server.browser.sessions()).toMatchObject([expected]),
    { timeout }
  );

describe('capture route', () => {
  beforeAll(async () => {
    server = await startServer();
  });

  beforeEach(async () => {
    await server.browser.answerWith('opens');
    server.clearLogs();
  });

  afterAll(() => server.close());

  it.each(['light', 'dark'])(
    'tells the site its visitor prefers %s before opening it, and closes the session',
    async (colourScheme) => {
      const response = await captureIn(colourScheme);

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/png');
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(
        PNG_SIGNATURE
      );
      await expectOnlySession({
        visits: [{ address: 'https://vuejs.org/guide', colourScheme }],
        closed: true
      });
    }
  );

  it.each(['light', 'dark'])(
    'takes a PNG of the top of a settled page on a desktop screen at 2×, in %s',
    async (colourScheme) => {
      await captureIn(colourScheme);

      expect(await server.browser.sessions()).toMatchObject([
        {
          visits: [
            { viewport: { width: 1440, height: 900, deviceScaleFactor: 2 } }
          ],
          screenshots: [
            { format: 'png', beyondViewport: false, afterSettling: true }
          ]
        }
      ]);
    }
  );

  it('opens a new session for each Capture, not kept alive nor recorded', async () => {
    await captureIn('dark');
    await captureIn('dark');

    await vi.waitFor(async () =>
      expect(await server.browser.sessions()).toMatchObject([
        { visits: [{}], closed: true },
        { visits: [{}], closed: true }
      ])
    );
    const sessions = await server.browser.sessions();
    expect(sessions.map(({ options }) => options)).toEqual([{}, {}]);
  });

  it('takes a light Capture when the request names no colour scheme', async () => {
    const response = await capture('vuejs.org');

    expect(response.status).toBe(200);
    expect(await server.browser.sessions()).toMatchObject([
      { visits: [{ colourScheme: 'light' }] }
    ]);
  });

  it.each(['sepia', 'Dark', '', null, 1, ['dark']])(
    'refuses the colour scheme %j and never reaches the browser',
    async (colourScheme) => {
      const response = await captureIn(colourScheme);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ kind: 'invalid' });
      expect(await server.browser.sessions()).toEqual([]);
    }
  );

  it(
    'gives a page 15 seconds to settle, then answers unopened and closes the session',
    async () => {
      await server.browser.answerWith('neverSettles');
      const start = Date.now();

      const response = await captureIn('dark');
      const waited = Date.now() - start;

      expect(response.status).toBe(502);
      expect(waited).toBeGreaterThan(14_000);
      expect(waited).toBeLessThan(18_000);
      await expectOnlySession({ screenshots: [], closed: true });
    },
    NAVIGATION_TEST_TIMEOUT
  );

  it.each([
    ['an IP address', JSON.stringify({ address: '192.168.1.1' })],
    ['a local name', JSON.stringify({ address: 'printer.local' })],
    ['credentials', JSON.stringify({ address: 'https://me:pw@vuejs.org' })],
    ['another scheme', JSON.stringify({ address: 'file:///etc/passwd' })],
    [
      'a local name in dark',
      JSON.stringify({ address: 'printer.local', colourScheme: 'dark' })
    ],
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
    expect(await server.browser.sessions()).toEqual([]);
  });

  it.each([
    ['application/x-www-form-urlencoded', 'address=vuejs.org'],
    ['text/plain', ADDRESS_AS_JSON],
    ['text/plain; charset=application/json', ADDRESS_AS_JSON],
    ['', ADDRESS_AS_JSON],
    ['text/plain', DARK_REQUEST_AS_JSON]
  ])(
    'refuses a body another site can send without asking, as "%s"',
    async (mediaType, body) => {
      const response = await submitFromAnotherSite(mediaType, body);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ kind: 'invalid' });
      expect(await server.browser.sessions()).toEqual([]);
    }
  );

  it('reads JSON that names its charset', async () => {
    const response = await server.post('/api/capture', ADDRESS_AS_JSON, {
      'cf-connecting-ip': newVisitor(),
      'content-type': 'Application/JSON; charset=utf-8'
    });

    expect(response.status).toBe(200);
  });

  it.each([
    ['new-session limit', 'rateLimited'],
    ['used-up day', 'usedUp']
  ] as const)('answers busy at the %s', async (_name, limit) => {
    await server.browser.answerWith(limit);

    const response = await capture('vuejs.org');

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ kind: 'busy' });
  });

  it.each(['cannotConnect', 'cannotOpen', 'cannotShoot', 'breaks'] as const)(
    'answers unopened and closes the session when the browser answers %s',
    async (answer) => {
      await server.browser.answerWith(answer);

      const response = await captureIn('dark');

      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({ kind: 'unopened' });
      await expectOnlySession({ closed: true });
    }
  );

  it('never falls back to light when a dark Capture fails', async () => {
    await server.browser.answerWith('cannotOpen');

    await captureIn('dark');

    await expectOnlySession({ visits: [{ colourScheme: 'dark' }] });
  });

  it('closes the session when the person leaves mid-Capture', async () => {
    await server.browser.answerWith('opensSlowly');

    const outcome = await server.postAndLeaveAfter(
      1_000,
      '/api/capture',
      ADDRESS_AS_JSON,
      { 'cf-connecting-ip': newVisitor() }
    );

    expect(outcome).toBe('left');
    expect(await server.browser.sessions()).toEqual([]);
    await expectOnlySession({ closed: true }, 3_000);
  });

  it.each([
    ['cannotOpen', 'secret-page.example/plans', 'unopened'],
    ['cannotConnect', 'secret-page.example/plans', 'unopened'],
    ['cannotShoot', 'secret-page.example/plans', 'unopened'],
    ['breaks', 'secret-page.example/plans', 'unopened'],
    ['rateLimited', 'secret-page.example/plans', 'busy'],
    ['usedUp', 'secret-page.example/plans', 'busy'],
    ['opens', 'https://me:pw@secret-page.example', 'invalid']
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
          await server.browser.answerWith('opens');

          return {
            allowed,
            fifth: await capture('vuejs.org', ip),
            askedOfBrowser: await server.browser.sessions(),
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
    'counts light and dark Captures toward one limit',
    async () => {
      const statuses = await withinOneMinute(async () => {
        const ip = newVisitor();

        return [
          (await captureIn('light', ip)).status,
          (await captureIn('dark', ip)).status,
          (await captureIn('light', ip)).status,
          (await captureIn('dark', ip)).status,
          (await captureIn('dark', ip)).status
        ];
      });

      expect(statuses).toEqual([200, 200, 200, 200, 429]);
    },
    LIMIT_TEST_TIMEOUT
  );

  it(
    "does not count a refused address, an unknown colour scheme or another site's form toward the limit",
    async () => {
      const allowed = await withinOneMinute(async () => {
        const ip = newVisitor();
        await capture('printer.local', ip);
        await captureIn('sepia', ip);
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

describe('capture route at the 25-second limit', () => {
  it.concurrent.each([
    ['a browser that opens late', 'opensTooLate', { visits: [], closed: true }],
    [
      'a screenshot that never comes',
      'neverShoots',
      { visits: [{}], screenshots: [{}], closed: true }
    ]
  ] as const)(
    'gives up on %s, closes its session and logs the kind only',
    async (_name, answer, session) => {
      const slowServer = await startServer();

      try {
        await slowServer.browser.answerWith(answer);
        const start = Date.now();

        const response = await slowServer.post(
          '/api/capture',
          JSON.stringify({ address: 'secret-page.example/plans' }),
          { 'cf-connecting-ip': newVisitor() }
        );
        const waited = Date.now() - start;

        expect(response.status).toBe(502);
        expect(await response.json()).toEqual({ kind: 'unopened' });
        expect(waited).toBeGreaterThan(CAPTURE_LIMIT - 1_000);
        expect(waited).toBeLessThan(CAPTURE_LIMIT + 1_500);
        await vi.waitFor(
          async () =>
            expect(await slowServer.browser.sessions()).toMatchObject([
              session
            ]),
          { timeout: 5_000 }
        );
        expect(slowServer.logs()).toEqual(['Capture failed: unopened']);
      } finally {
        await slowServer.close();
      }
    },
    CAPTURE_LIMIT_TEST_TIMEOUT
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
    expect(await brokenServer.browser.sessions()).toEqual([]);
    await vi.waitFor(() =>
      expect(brokenServer.logs()).toEqual(['Capture failed: unopened'])
    );
  });
});
