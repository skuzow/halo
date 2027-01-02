import { readFile } from 'node:fs/promises';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { iconLinks } from './testing/head';
import { icoImageSizes, pngSize, publicFile } from './testing/iconFiles';

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountApp = async (route: string) => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });
};

afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

const addresses = [
  '/',
  '/es',
  '/legal-notice',
  '/es/aviso-legal',
  '/privacy',
  '/es/privacidad',
  '/terms',
  '/es/terminos'
];

describe('page head', () => {
  it.each(addresses)(
    'names the 32px ICO, the SVG and the Apple touch icon as the icons of %s',
    async (route) => {
      await mountApp(route);

      await vi.waitFor(() =>
        expect(iconLinks()).toEqual([
          {
            rel: 'icon',
            href: '/favicon.ico',
            type: null,
            sizes: '32x32'
          },
          {
            rel: 'icon',
            href: '/favicon.svg',
            type: 'image/svg+xml',
            sizes: null
          },
          {
            rel: 'apple-touch-icon',
            href: '/apple-touch-icon.png',
            type: null,
            sizes: null
          }
        ])
      );
    }
  );
});

describe('icon files', () => {
  it('serves /favicon.ico as an ICO with 16, 32 and 48px images', async () => {
    expect(await icoImageSizes(publicFile('/favicon.ico'))).toEqual([
      { width: 16, height: 16 },
      { width: 32, height: 32 },
      { width: 48, height: 48 }
    ]);
  });

  it('serves /apple-touch-icon.png as a 180px PNG', async () => {
    expect(await pngSize(publicFile('/apple-touch-icon.png'))).toEqual({
      width: 180,
      height: 180
    });
  });

  it('serves /favicon.svg as an SVG image', async () => {
    expect(await readFile(publicFile('/favicon.svg'), 'utf8')).toMatch(
      /^<svg\s[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/
    );
  });
});
