import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';
import { PNG, startServer } from '~~/server/testing/startServer';

let server: Awaited<ReturnType<typeof startServer>>;

const capture = (address: unknown) =>
  server.post('/api/capture', JSON.stringify({ address }));

beforeAll(async () => {
  server = await startServer();
});

beforeEach(async () => {
  await server.browser.answerWith('image');
  server.clearLogs();
});

afterAll(() => server.close());

describe('capture route', () => {
  it('answers with the PNG and lets nothing store it', async () => {
    const response = await capture('vuejs.org/guide');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(PNG);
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
    const response = await server.post('/api/capture', body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ kind: 'invalid' });
    expect(await server.browser.requests()).toEqual([]);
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
});
