import { execFileSync, spawn } from 'node:child_process';
import { openSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const START_TIMEOUT = 120_000;
const STOP_TIMEOUT = 10_000;
const FAILED = 1;

const [action, folder] = process.argv.slice(2);
const stateFile = join(folder ?? '', 'app.json');
const logFile = join(folder ?? '', 'app.log');

const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const processes = () =>
  execFileSync('ps', ['-axo', 'pid=,ppid=,pgid=,lstart='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((line) => {
      const [pid, parent, group, ...started] = line.trim().split(/\s+/);
      return {
        pid: Number(pid),
        parent: Number(parent),
        group: Number(group),
        started: started.join(' ')
      };
    });

const familyOf = (root) => {
  const all = processes();
  const family = all.filter(({ pid, group }) => pid === root || group === root);
  for (const { pid } of family)
    family.push(
      ...all.filter((other) => other.parent === pid && !family.includes(other))
    );
  return family;
};

const stillRunning = (family) => {
  const all = processes();
  return family.filter(({ pid, started }) =>
    all.some((other) => other.pid === pid && other.started === started)
  );
};

const signal = (family, name) => {
  for (const { pid } of family) {
    try {
      process.kill(pid, name);
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
  }
};

const stop = async ({ pid, started }) => {
  const isOurs = stillRunning([{ pid, started }]).length > 0;
  const family = isOurs
    ? familyOf(pid)
    : processes().filter(({ group }) => group === pid);
  signal(family, 'SIGTERM');

  const deadline = Date.now() + STOP_TIMEOUT;
  while (stillRunning(family).length && Date.now() < deadline) await sleep(200);
  signal(stillRunning(family), 'SIGKILL');
};

const answers = async (url) => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(30_000) })).ok;
  } catch {
    return false;
  }
};

const start = async () => {
  const url = `http://127.0.0.1:${await freePort()}`;
  const log = openSync(logFile, 'w');
  const child = spawn(
    'pnpm',
    ['dev', '--host', '127.0.0.1', '--port', new URL(url).port],
    { detached: true, stdio: ['ignore', log, log] }
  );
  const { started } = processes().find(({ pid }) => pid === child.pid);
  const app = { url, pid: child.pid, started };
  writeFileSync(stateFile, JSON.stringify(app));

  const deadline = Date.now() + START_TIMEOUT;
  while (Date.now() < deadline && child.exitCode === null) {
    if (await answers(url)) {
      child.unref();
      console.log(url);
      return;
    }
    await sleep(500);
  }
  await stop(app);
  console.error(readFileSync(logFile, 'utf8').slice(-4000));
  process.exitCode = FAILED;
};

if (action === 'start' && folder) await start();
else if (action === 'stop' && folder)
  await stop(JSON.parse(readFileSync(stateFile, 'utf8')));
else {
  console.error(
    'Usage: node app.mjs start|stop <folder outside the repository>'
  );
  process.exitCode = FAILED;
}
