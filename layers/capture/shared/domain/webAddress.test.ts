import { describe, expect, it } from 'vitest';
import type { WebAddress } from './webAddress';
import { readWebAddress, tidyWebAddress } from './webAddress';

describe('readWebAddress', () => {
  it.each([
    ['vuejs.org', 'https://vuejs.org/'],
    ['http://vuejs.org', 'http://vuejs.org/'],
    ['  vuejs.org/guide  ', 'https://vuejs.org/guide'],
    ['vuejs.org:8080', 'https://vuejs.org:8080/'],
    ['http://vuejs.org:22/guide', 'http://vuejs.org:22/guide'],
    ['vuejs.org.', 'https://vuejs.org./'],
    ['localhost.dev', 'https://localhost.dev/'],
    ['local.internal.com', 'https://local.internal.com/'],
    ['notlocal.mylocal', 'https://notlocal.mylocal/'],
    ['1.1.1.1.nip.io', 'https://1.1.1.1.nip.io/'],
    ['vuejs.org/@user:pass', 'https://vuejs.org/@user:pass']
  ])('reads %j as the public address %s', (typed, url) => {
    expect(readWebAddress(typed)).toEqual({ kind: 'address', url });
  });

  it.each(['', '   '])('reads %j as empty', (typed) => {
    expect(readWebAddress(typed)).toEqual({ kind: 'empty' });
  });

  it.each([
    'vuejs',
    'vue js.org',
    'ftp://vuejs.org',
    'mailto:hi@vuejs.org',
    'https://'
  ])('refuses %j as not a web address', (typed) => {
    expect(readWebAddress(typed)).toEqual({ kind: 'invalid' });
  });

  it.each([
    '127.0.0.1',
    'https://8.8.8.8/dns',
    '10.0.0.1:8080',
    '127.0.0.1.',
    '127.1',
    '2130706433',
    '2130706433:80',
    '0x7f000001',
    '0x7f.0.0.1',
    '0177.0.0.1',
    'http://[::1]',
    '[::1]:3000',
    '[2001:db8::1]',
    '[::ffff:127.0.0.1]',
    '::1'
  ])('refuses %j as a raw IP address', (typed) => {
    expect(readWebAddress(typed)).toEqual({ kind: 'invalid' });
  });

  it.each([
    'printer.local',
    'printer.local.',
    'http://printer.LOCAL:631',
    'metadata.google.internal',
    'metadata.google.internal.',
    'app.localhost',
    'app.localhost.:3000',
    'localhost',
    'localhost.',
    'printer.local..'
  ])('refuses %j as a local name', (typed) => {
    expect(readWebAddress(typed)).toEqual({ kind: 'invalid' });
  });

  it.each([
    'https://user:pass@vuejs.org',
    'https://user@vuejs.org',
    'https://:pass@vuejs.org',
    'user@vuejs.org',
    'user:pass@vuejs.org',
    'user:123@vuejs.org'
  ])('refuses %j for holding a username or password', (typed) => {
    expect(readWebAddress(typed)).toEqual({ kind: 'invalid' });
  });
});

describe('tidyWebAddress', () => {
  it.each([
    ['https://vuejs.org/', 'vuejs.org'],
    ['http://vuejs.org/guide', 'vuejs.org/guide'],
    ['https://vuejs.org/guide/', 'vuejs.org/guide'],
    ['https://vuejs.org:8080/docs?x=1#top', 'vuejs.org:8080/docs?x=1#top'],
    [
      'https://vuejs.org/?to=https://skuz.link',
      'vuejs.org/?to=https://skuz.link'
    ]
  ])('tidies %s to %s', (url, tidied) => {
    expect(tidyWebAddress(url)).toBe(tidied);
  });

  it.each([
    ['españa.es', 'españa.es'],
    ['https://ESPAÑA.es:8080/guía/', 'españa.es:8080/guía'],
    ['  españa.es  ', 'españa.es'],
    ['espan\u0303a.es', 'españa.es'],
    ['espa%C3%B1a.es', 'españa.es'],
    ['españa。es', 'españa.es'],
    ['https:\\\\españa.es\\guía', 'españa.es/guía'],
    ['日本.jp', '日本.jp'],
    ['xn--espaa-rta.es', 'xn--espaa-rta.es']
  ])('keeps the typed host of %j readable as %s', (typed, tidied) => {
    const reading = readWebAddress(typed);

    expect(reading).toMatchObject({ kind: 'address' });
    expect(tidyWebAddress((reading as WebAddress).url, typed)).toBe(tidied);
  });

  it('shows the encoded host when the typed one hides a character', () => {
    expect(tidyWebAddress('https://xn--espaa-rta.es/', 'espa\u00ADña.es')).toBe(
      'xn--espaa-rta.es'
    );
  });

  it.each([
    [
      'https://es.wikipedia.org/wiki/Espa%C3%B1a',
      'es.wikipedia.org/wiki/España'
    ],
    ['https://vuejs.org/?q=%E6%97%A5#%f0%9f%98%80', 'vuejs.org/?q=日#😀'],
    ['https://vuejs.org/a%2Fb%25C3%25B1', 'vuejs.org/a%2Fb%25C3%25B1'],
    ['https://vuejs.org/%E0%A4%A', 'vuejs.org/%E0%A4%A'],
    ['https://vuejs.org/%FF%C3/%C3%B1', 'vuejs.org/%FF%C3/ñ'],
    ['https://vuejs.org/a%20b%0Ac', 'vuejs.org/a%20b%0Ac'],
    [
      'https://vuejs.org/%C2%A0%E3%80%80%C2%85%E2%80%AE%E2%80%8B',
      'vuejs.org/%C2%A0%E3%80%80%C2%85%E2%80%AE%E2%80%8B'
    ]
  ])('decodes only the readable characters of %s', (url, tidied) => {
    expect(tidyWebAddress(url)).toBe(tidied);
  });
});
