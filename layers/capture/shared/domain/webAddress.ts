export type WebAddress = { kind: 'address'; url: string };

export type WebAddressReading =
  WebAddress | { kind: 'empty' } | { kind: 'invalid' };

const SCHEME_AHEAD = /^[a-z][a-z0-9+.-]*:/i;

const HOST_AND_PORT = /^[^\s/:@]+:\d+(?:[/?#]|$)/;

const WEB_PROTOCOLS = new Set(['http:', 'https:']);

const hasScheme = (address: string) =>
  SCHEME_AHEAD.test(address) && !HOST_AND_PORT.test(address);

const withScheme = (address: string) =>
  hasScheme(address) ? address : `https://${address}`;

const ALL_DIGITS = /^\d+$/;

const LOCAL_ENDINGS = new Set(['local', 'internal', 'localhost']);

const withoutTrailingDot = (hostname: string) =>
  hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;

const isPublicName = (hostname: string) => {
  const labels = withoutTrailingDot(hostname).split('.');
  const ending = labels.at(-1)!;

  return (
    labels.length > 1 &&
    labels.every(Boolean) &&
    !ALL_DIGITS.test(ending) &&
    !LOCAL_ENDINGS.has(ending)
  );
};

const holdsCredentials = (url: URL) => Boolean(url.username || url.password);

const isPublicWebUrl = (url: URL) =>
  WEB_PROTOCOLS.has(url.protocol) &&
  isPublicName(url.hostname) &&
  !holdsCredentials(url);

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

  if (!url || !isPublicWebUrl(url)) {
    return { kind: 'invalid' };
  }

  return { kind: 'address', url: url.href };
};

export const tidyWebAddress = (url: string) =>
  url.replace(/^https?:\/\//, '').replace(/\/$/, '');
