import { WorkerEntrypoint } from 'cloudflare:workers';
import type { BrowserSession, PageBehaviour } from './devToolsConversation';
import { converse } from './devToolsConversation';

export type BrowserAnswer = PageBehaviour | 'rateLimited';

const SESSIONS_PATH = '/v1/devtools/browser';

let answer: BrowserAnswer = 'opens';

let sessions: BrowserSession[] = [];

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

const connect = (session: BrowserSession, behaviour: PageBehaviour) => {
  const { 0: client, 1: server } = new WebSocketPair();
  converse(server, session, behaviour);

  return new Response(null, { status: 101, webSocket: client });
};

export default class BrowserStandIn extends WorkerEntrypoint {
  answerWith(next: BrowserAnswer) {
    answer = next;
    sessions = [];
  }

  sessions() {
    return sessions;
  }

  override fetch(request: Request) {
    const { pathname, searchParams } = new URL(request.url);

    if (answer === 'rateLimited') {
      return new Response('Rate limit exceeded', { status: 429 });
    }

    if (request.method === 'POST' && pathname === SESSIONS_PATH) {
      return openSession(searchParams);
    }

    const session = sessions.find(
      ({ id }) => pathname === `${SESSIONS_PATH}/${id}`
    );

    return session
      ? connect(session, answer)
      : new Response('Not found', { status: 404 });
  }
}
