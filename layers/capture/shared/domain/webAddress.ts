export type WebAddress = { kind: 'address'; url: string };

export type WebAddressRefusal = { kind: 'empty' } | { kind: 'invalid' };

export type WebAddressReading = WebAddress | WebAddressRefusal;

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

const ENCODED_NON_ASCII = /%[c-f][0-9a-f](?:%[89ab][0-9a-f])+/gi;

const BLANK_OR_INVISIBLE = /[\p{C}\p{Z}]/u;

const decodeReadable = (text: string) =>
  text.replace(ENCODED_NON_ASCII, (encoded) => {
    try {
      const decoded = decodeURIComponent(encoded);

      return BLANK_OR_INVISIBLE.test(decoded) ? encoded : decoded;
    } catch {
      return encoded;
    }
  });

const TYPED_HOST = /^[^:]+:[/\\]*([^/\\?#:]+)/;

const READABLE_HOST = /^[\p{L}\p{M}\p{N}.-]+$/u;

const readTypedHost = (typed: string) =>
  decodeReadable(TYPED_HOST.exec(withScheme(typed.trim()))?.[1] ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('\u3002', '.');

const readableHost = ({ hostname }: URL, typed: string) => {
  const typedHost = readTypedHost(typed);
  const isSameHost =
    READABLE_HOST.test(typedHost) && parseUrl(typedHost)?.hostname === hostname;

  return isSameHost ? typedHost : hostname;
};

export const tidyWebAddress = (url: string, typed = url) => {
  const parsed = new URL(url);
  const afterHost = url
    .replace(/^https?:\/\//, '')
    .slice(parsed.hostname.length);

  return `${readableHost(parsed, typed)}${decodeReadable(afterHost)}`.replace(
    /\/$/,
    ''
  );
};
