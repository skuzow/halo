import { WorkerEntrypoint } from 'cloudflare:workers';
import type { BrowserSession, PageBehaviour } from './devToolsConversation';
import { converse } from './devToolsConversation';

export type BrowserAnswer =
  | PageBehaviour
  | 'cannotConnect'
  | 'opensSlowly'
  | 'opensTooLate'
  | 'rateLimited'
  | 'usedUp';

const SESSIONS_PATH = '/v1/devtools/browser';

const OPENING_TIMES: Partial<Record<BrowserAnswer, number>> = {
  opensSlowly: 2_000,
  opensTooLate: 27_000
};

const LIMIT_MESSAGES: Partial<Record<BrowserAnswer, string>> = {
  rateLimited: 'Rate limit exceeded',
  usedUp: 'Browser time limit exceeded for today'
};

let answer: BrowserAnswer = 'opens';

let sessions: BrowserSession[] = [];

const disconnections = new Map<string, () => void>();

const openSession = (options: URLSearchParams) => {
  const id = crypto.randomUUID();
  sessions.push({
    id,
    options: Object.fromEntries(options),
    visits: [],
    screenshots: [],
    closed: false
  });

  return Response.json({ sessionId: id });
};

const closeSession = (session: BrowserSession) => {
  session.closed = true;
  disconnections.get(session.id)?.();

  return Response.json({ status: 'closed' });
};

const untilClosed = (session: BrowserSession) =>
  new Promise<void>((resolve) => {
    disconnections.set(session.id, resolve);
  });

export default class BrowserStandIn extends WorkerEntrypoint {
  answerWith(next: BrowserAnswer) {
    answer = next;
    sessions = [];
  }

  sessions() {
    return sessions;
  }

  override async fetch(request: Request) {
    const { pathname, searchParams } = new URL(request.url);
    const limitMessage = LIMIT_MESSAGES[answer];

    if (limitMessage) return new Response(limitMessage, { status: 429 });

    if (request.method === 'POST' && pathname === SESSIONS_PATH) {
      await scheduler.wait(OPENING_TIMES[answer] ?? 0);

      return openSession(searchParams);
    }

    const session = sessions.find(
      ({ id }) => pathname === `${SESSIONS_PATH}/${id}`
    );

    if (!session) return new Response('Not found', { status: 404 });

    if (request.method === 'DELETE') return closeSession(session);

    if (answer === 'cannotConnect') {
      return new Response('Internal server error', { status: 500 });
    }

    return this.converseIn(session, answer as PageBehaviour);
  }

  private converseIn(session: BrowserSession, behaviour: PageBehaviour) {
    const { 0: client, 1: server } = new WebSocketPair();
    converse(server, session, behaviour);
    this.ctx.waitUntil(untilClosed(session).then(() => server.close()));

    return new Response(null, { status: 101, webSocket: client });
  }
}
