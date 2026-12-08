import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const hazeglowCore = readFileSync(
  join(process.cwd(), 'node_modules/hazeglow/dist/core.mjs'),
  'utf8'
);

describe('hazeglow/core', () => {
  it('imports no other module', () => {
    expect(hazeglowCore).not.toMatch(/\bimport\s*[({"'\w*]/);
  });

  it.each([
    'fetch',
    'XMLHttpRequest',
    'WebSocket',
    'sendBeacon',
    'EventSource',
    'Worker',
    'http:',
    'https:',
    'localStorage',
    'sessionStorage',
    'indexedDB',
    'cookie',
    'new Image',
    '.src'
  ])('never reaches the network or browser storage through %s', (api) => {
    expect(hazeglowCore).not.toContain(api);
  });

  it('creates no element but a canvas', () => {
    expect(hazeglowCore.match(/createElement\([^)]*\)/g)).toEqual([
      'createElement("canvas")'
    ]);
  });
});
