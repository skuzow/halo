import type { Source } from './source';

export type WebAddressReading =
  | Extract<Source, { kind: 'address' }>
  | { kind: 'empty' }
  | { kind: 'invalid' };

const SCHEME_AHEAD = /^[a-z][a-z0-9+.-]*:/i;

const HOST_AND_PORT = /^[^\s/:@]+:\d+(?:[/?#]|$)/;

const WEB_PROTOCOLS = new Set(['http:', 'https:']);

const hasScheme = (address: string) =>
  SCHEME_AHEAD.test(address) && !HOST_AND_PORT.test(address);

const withScheme = (address: string) =>
  hasScheme(address) ? address : `https://${address}`;

const parseUrl = (address: string) => {
  try {
    return new URL(withScheme(address));
  } catch {
    return undefined;
  }
};

export const readWebAddress = (typed: string): WebAddressReading => {
  const address = typed.trim();

  if (!address) {
    return { kind: 'empty' };
  }

  if (/\s/.test(address)) {
    return { kind: 'invalid' };
  }

  const url = parseUrl(address);

  if (!url || !WEB_PROTOCOLS.has(url.protocol) || !url.hostname.includes('.')) {
    return { kind: 'invalid' };
  }

  return { kind: 'address', url: url.href };
};
