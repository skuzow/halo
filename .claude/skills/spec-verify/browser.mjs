import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const OUTSIDE_HOST = 'example.com';
const TIMEOUT = 15_000;

const CHROMES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  join(
    homedir(),
    'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ),
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
];

const KEYS = {
  Tab: { code: 'Tab', windowsVirtualKeyCode: 9 },
  Enter: { code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Escape: { code: 'Escape', windowsVirtualKeyCode: 27 },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  Backspace: { code: 'Backspace', windowsVirtualKeyCode: 8 },
  Home: { code: 'Home', windowsVirtualKeyCode: 36 },
  End: { code: 'End', windowsVirtualKeyCode: 35 },
  ArrowLeft: { code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowUp: { code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowRight: { code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  ArrowDown: { code: 'ArrowDown', windowsVirtualKeyCode: 40 }
};

const MODIFIERS = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };

const STATES = [
  'focused',
  'disabled',
  'checked',
  'pressed',
  'expanded',
  'invalid',
  'selected'
];

const until = async (read, problem, timeout = TIMEOUT) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await sleep(100);
  }
  throw new Error(`${problem} after ${timeout} ms`);
};

const startChrome = async () => {
  const path = CHROMES.find((candidate) => candidate && existsSync(candidate));
  if (!path)
    throw new Error('No Chrome found: set CHROME_PATH to its executable');

  const profile = mkdtempSync(join(tmpdir(), 'spec-verify-'));
  const chrome = spawn(
    path,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--disable-background-networking',
      '--disable-component-update',
      `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE ${OUTSIDE_HOST}`,
      'about:blank'
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  );
  const closed = new Promise((resolve) => chrome.once('exit', resolve));
  const kill = () => chrome.kill('SIGKILL');
  process.once('exit', kill);

  let output = '';
  chrome.stderr.on('data', (chunk) => (output += chunk));
  const socketUrl = await until(
    () => output.match(/DevTools listening on (ws:\S+)/)?.[1],
    'Chrome did not start'
  );

  const close = async () => {
    kill();
    await closed;
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  };
  return { port: new URL(socketUrl).port, close };
};

const connect = async (port) => {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const { webSocketDebuggerUrl } = targets.find(({ type }) => type === 'page');
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('Chrome refused the connection'));
  });

  const waiting = new Map();
  const listeners = [];
  socket.onmessage = ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data);
    if (!id) return listeners.forEach((listener) => listener(method, params));
    const { resolve, reject } = waiting.get(id);
    waiting.delete(id);
    if (error) reject(new Error(error.message));
    else resolve(result);
  };

  let lastId = 0;
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++lastId, { resolve, reject });
      socket.send(JSON.stringify({ id: lastId, method, params }));
    });
  return { send, listen: (listener) => listeners.push(listener) };
};

const isOutside = (url, base) =>
  /^(https?|wss?):/.test(url) && new URL(url).host !== new URL(base).host;

const watch = (listen, base) => {
  const problems = [];
  const urls = new Map();

  listen((method, params) => {
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails;
      problems.push(`exception: ${exception?.description ?? text}`);
    }
    if (
      method === 'Runtime.consoleAPICalled' &&
      ['error', 'warning', 'assert'].includes(params.type)
    )
      problems.push(
        `console ${params.type}: ${params.args.map(({ value, description }) => value ?? description).join(' ')}`
      );
    if (method === 'Log.entryAdded' && params.entry.level === 'error')
      problems.push(`browser: ${params.entry.text} ${params.entry.url ?? ''}`);
    if (method === 'Network.requestWillBeSent') {
      const { url, method: verb } = params.request;
      urls.set(params.requestId, `${verb} ${url}`);
      if (isOutside(url, base))
        problems.push(`outside request: ${verb} ${url}`);
    }
    if (method === 'Network.responseReceived' && params.response.status >= 400)
      problems.push(
        `HTTP ${params.response.status}: ${urls.get(params.requestId)}`
      );
    if (method === 'Network.loadingFailed' && !params.canceled)
      problems.push(
        `failed request: ${urls.get(params.requestId)} ${params.errorText}`
      );
  });
  return problems;
};

export const openBrowser = async ({ url, width = 1280, theme = 'dark' }) => {
  const chrome = await startChrome();
  const { send, listen } = await connect(chrome.port);
  const problems = watch(listen, url);

  const resize = (newWidth) =>
    send('Emulation.setDeviceMetricsOverride', {
      width: newWidth,
      height: newWidth < 768 ? 844 : 800,
      deviceScaleFactor: 2,
      mobile: newWidth < 768
    });

  const setTheme = (value) =>
    send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value }]
    });

  for (const domain of ['Page', 'Runtime', 'Log', 'Network', 'DOM'])
    await send(`${domain}.enable`);
  await send('Accessibility.enable');
  await resize(width);
  await setTheme(theme);

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (exceptionDetails)
      throw new Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text
      );
    return result.value;
  };

  const goto = async (path) => {
    const { errorText } = await send('Page.navigate', {
      url: new URL(path, url).href
    });
    if (errorText) throw new Error(`${path}: ${errorText}`);
    await until(
      () =>
        evaluate(
          `document.readyState === 'complete' && window.useNuxtApp?.()?.isHydrating === false`
        ).catch(() => false),
      `${path} did not become interactive`,
      60_000
    );
  };

  const visibleNodes = async () => {
    const { nodes } = await send('Accessibility.getFullAXTree');
    const byId = new Map(nodes.map((node) => [node.nodeId, node]));
    const inOrder = ({ childIds = [], ...node }, parentName) => {
      const name = node.name?.value ?? '';
      const repeatsParent =
        node.role?.value === 'StaticText' && name === parentName;
      return [
        ...(node.ignored || repeatsParent ? [] : [node]),
        ...childIds
          .map((id) => byId.get(id))
          .filter(Boolean)
          .flatMap((child) => inOrder(child, name || parentName))
      ];
    };

    return inOrder(nodes[0]).map(
      ({ role, name, value, properties = [], backendDOMNodeId }) => ({
        role: role?.value,
        name: name?.value ?? '',
        value: value?.value,
        states: properties
          .filter(
            ({ name: key, value: state }) =>
              STATES.includes(key) && ![false, 'false'].includes(state.value)
          )
          .map(({ name: key, value: state }) => `${key}=${state.value}`),
        backendDOMNodeId
      })
    );
  };

  const find = (role, name, timeout) =>
    until(
      async () =>
        (await visibleNodes()).find(
          (node) =>
            node.role === role &&
            (name instanceof RegExp ? name.test(node.name) : node.name === name)
        ),
      `No ${role} "${name}" on the screen`,
      timeout
    );

  const centreOf = async ({ backendDOMNodeId }) => {
    await send('DOM.scrollIntoViewIfNeeded', {
      backendNodeId: backendDOMNodeId
    });
    const { quads } = await send('DOM.getContentQuads', {
      backendNodeId: backendDOMNodeId
    });
    const [x1, y1, , , x2, y2] = quads[0];
    return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  };

  const mouse = (type, point, options = {}) =>
    send('Input.dispatchMouseEvent', { type, ...point, ...options });

  const hover = async (role, name) => {
    const point = await centreOf(await find(role, name));
    await mouse('mouseMoved', point);
    return point;
  };

  const click = async (role, name) => {
    const point = await hover(role, name);
    const left = { button: 'left', clickCount: 1 };
    await mouse('mousePressed', point, left);
    await mouse('mouseReleased', point, left);
  };

  const press = async (combination) => {
    const names = combination.split('+');
    const name = names.pop();
    const modifiers = names.reduce((sum, key) => sum + MODIFIERS[key], 0);
    const key = {
      key: name,
      modifiers,
      ...(KEYS[name] ?? {
        code: `Key${name.toUpperCase()}`,
        windowsVirtualKeyCode: name.toUpperCase().charCodeAt(0),
        ...(modifiers ? {} : { text: name })
      })
    };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...key });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key, text: '' });
  };

  const type = async (text) => {
    for (const character of text)
      await send('Input.dispatchKeyEvent', { type: 'char', text: character });
  };

  const paste = (text) => send('Input.insertText', { text });

  const read = async () =>
    (await visibleNodes())
      .filter(
        ({ role, name, value }) =>
          !['InlineTextBox', 'none', 'generic'].includes(role) &&
          (name || value !== undefined)
      )
      .map(({ role, name, value, states }) =>
        [
          role,
          JSON.stringify(name),
          value !== undefined && `value=${JSON.stringify(value)}`,
          ...states
        ]
          .filter(Boolean)
          .join(' ')
      )
      .join('\n');

  const screenshot = async (file) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file, Buffer.from(data, 'base64'));
  };

  return {
    goto,
    find,
    click,
    hover,
    press,
    type,
    paste,
    read,
    screenshot,
    resize,
    setTheme,
    evaluate,
    send,
    problems,
    close: chrome.close
  };
};
