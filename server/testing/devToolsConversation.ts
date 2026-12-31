import { PNG_SIGNATURE } from './pngSignature';

export type PageBehaviour =
  | 'opens'
  | 'cannotOpen'
  | 'breaks'
  | 'neverSettles'
  | 'cannotShoot'
  | 'neverShoots';

export type Viewport = {
  width: number;
  height: number;
  deviceScaleFactor: number;
};

export type BrowserSession = {
  id: string;
  options: Record<string, string>;
  visits: {
    address: string;
    colourScheme: string | null;
    viewport: Viewport | null;
  }[];
  screenshots: {
    format: string;
    beyondViewport: boolean;
    afterSettling: boolean;
  }[];
  closed: boolean;
};

type Message = {
  id: number;
  method: string;
  sessionId?: string;
  params: {
    url: string;
    features: { name: string; value: string }[];
    format: string;
    captureBeyondViewport: boolean;
  } & Viewport;
};

const TAB = { targetId: 'TAB', sessionId: 'TAB-SESSION' };

const PAGE = { targetId: 'PAGE', sessionId: 'PAGE-SESSION' };

const BLANK_LOADER = 'BLANK-LOADER';

const ADDRESS_LOADER = 'ADDRESS-LOADER';

const SETTLING_TIME = 100;

const METHODS_WITH_EMPTY_ANSWER = [
  'Audits.enable',
  'Emulation.setTouchEmulationEnabled',
  'Log.enable',
  'Network.enable',
  'Page.enable',
  'Page.setLifecycleEventsEnabled',
  'Performance.enable',
  'Runtime.enable',
  'Runtime.runIfWaitingForDebugger',
  'Target.setDiscoverTargets',
  'WebMCP.enable'
];

const targetInfo = (type: 'tab' | 'page', attached: boolean) => ({
  targetId: type === 'tab' ? TAB.targetId : PAGE.targetId,
  type,
  title: '',
  url: type === 'tab' ? '' : 'about:blank',
  attached,
  canAccessOpener: false,
  browserContextId: 'DEFAULT-CONTEXT'
});

const frame = (url: string, loaderId: string) => ({
  id: PAGE.targetId,
  loaderId,
  url,
  domainAndRegistry: '',
  securityOrigin: '://',
  mimeType: 'text/html'
});

export const converse = (
  socket: WebSocket,
  session: BrowserSession,
  behaviour: PageBehaviour
) => {
  let colourScheme: string | null = null;
  let viewport: Viewport | null = null;
  let settled = false;

  const send = (message: object) => socket.send(JSON.stringify(message));

  const emit = (method: string, params: object, sessionId?: string) =>
    send({ method, params, sessionId });

  const emitLifecycle = (name: string) =>
    emit(
      'Page.lifecycleEvent',
      { frameId: PAGE.targetId, loaderId: ADDRESS_LOADER, name, timestamp: 0 },
      PAGE.sessionId
    );

  const loadAddress = (url: string) => {
    emitLifecycle('init');
    emit(
      'Page.frameNavigated',
      { frame: frame(url, ADDRESS_LOADER), type: 'Navigation' },
      PAGE.sessionId
    );
    emitLifecycle('DOMContentLoaded');
    emitLifecycle('load');

    if (behaviour === 'neverSettles') return;

    setTimeout(() => {
      settled = true;
      emitLifecycle('networkAlmostIdle');
    }, SETTLING_TIME);
  };

  const ANSWERS: Record<string, (message: Message) => void> = {
    ...Object.fromEntries(
      METHODS_WITH_EMPTY_ANSWER.map((method) => [
        method,
        ({ id, sessionId }: Message) => send({ id, result: {}, sessionId })
      ])
    ),
    'Target.getBrowserContexts': ({ id }) =>
      send({
        id,
        result: {
          browserContextIds: [],
          defaultBrowserContextId: 'DEFAULT-CONTEXT'
        }
      }),
    'Target.createTarget': ({ id }) => {
      emit('Target.targetCreated', { targetInfo: targetInfo('tab', false) });
      emit('Target.attachedToTarget', {
        sessionId: TAB.sessionId,
        targetInfo: targetInfo('tab', true),
        waitingForDebugger: true
      });
      emit('Target.targetCreated', { targetInfo: targetInfo('page', false) });
      send({ id, result: { targetId: PAGE.targetId } });
    },
    'Target.setAutoAttach': ({ id, sessionId }) => {
      if (sessionId === TAB.sessionId) {
        emit(
          'Target.attachedToTarget',
          {
            sessionId: PAGE.sessionId,
            targetInfo: targetInfo('page', true),
            waitingForDebugger: false
          },
          TAB.sessionId
        );
      }
      send({ id, result: {}, sessionId });
    },
    'Page.getFrameTree': ({ id, sessionId }) =>
      send({
        id,
        result: { frameTree: { frame: frame('about:blank', BLANK_LOADER) } },
        sessionId
      }),
    'Page.addScriptToEvaluateOnNewDocument': ({ id, sessionId }) =>
      send({ id, result: { identifier: '1' }, sessionId }),
    'Page.createIsolatedWorld': ({ id, sessionId }) =>
      send({ id, result: { executionContextId: 2 }, sessionId }),
    'Emulation.setDeviceMetricsOverride': ({ id, params, sessionId }) => {
      const { width, height, deviceScaleFactor } = params;
      viewport = { width, height, deviceScaleFactor };
      send({ id, result: {}, sessionId });
    },
    'Emulation.setEmulatedMedia': ({ id, params, sessionId }) => {
      colourScheme =
        params.features.find(({ name }) => name === 'prefers-color-scheme')
          ?.value ?? null;
      send({ id, result: {}, sessionId });
    },
    'Page.navigate': ({ id, params, sessionId }) => {
      session.visits.push({ address: params.url, colourScheme, viewport });

      if (behaviour === 'breaks') {
        socket.close(1011, 'The browser broke');
        return;
      }

      send({
        id,
        result: {
          frameId: PAGE.targetId,
          loaderId: ADDRESS_LOADER,
          isDownload: false,
          ...(behaviour === 'cannotOpen' && {
            errorText: 'net::ERR_CONNECTION_RESET'
          })
        },
        sessionId
      });

      if (behaviour !== 'cannotOpen') loadAddress(params.url);
    },
    'Page.captureScreenshot': ({ id, params, sessionId }) => {
      session.screenshots.push({
        format: params.format,
        beyondViewport: params.captureBeyondViewport,
        afterSettling: settled
      });

      if (behaviour === 'neverShoots') return;

      if (behaviour === 'cannotShoot') {
        send({
          id,
          error: { code: -32000, message: 'Unable to capture screenshot' },
          sessionId
        });
        return;
      }

      send({
        id,
        result: { data: btoa(String.fromCharCode(...PNG_SIGNATURE)) },
        sessionId
      });
    }
  };

  const refuse = ({ id, method, sessionId }: Message) =>
    send({
      id,
      error: { code: -32601, message: `'${method}' wasn't found` },
      sessionId
    });

  socket.accept();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data as string) as Message;

    (ANSWERS[message.method] ?? refuse)(message);
  });
};
