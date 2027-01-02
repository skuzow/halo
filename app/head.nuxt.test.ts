import { readFile } from 'node:fs/promises';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { imageFile, uploadFile } from './testing/createForm';
import {
  canonicalLinks,
  iconLinks,
  languageLinks,
  namedContents,
  ogContents
} from './testing/head';
import { icoImageSizes, pngSize, publicFile } from './testing/iconFiles';
import { imagesDecode } from './testing/imageDecoding';
import { reachPath } from './testing/navigation';
import { shotReading } from './testing/shot';
import {
  paintMockup,
  paintStyleThumbnail
} from '#layers/mockup/app/utils/paintMockup';
import { readShot } from '#layers/mockup/app/utils/readShot';

vi.mock(import('#layers/mockup/app/utils/readShot'), () => ({
  readShot: vi.fn()
}));

vi.mock(import('#layers/mockup/app/utils/paintMockup'), () => ({
  paintMockup: vi.fn(),
  paintStyleThumbnail: vi.fn(),
  stopPainting: vi.fn()
}));

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountApp = async (route: string) => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });
};

afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const ORIGIN = 'https://halo.skuzow.com';

const HOME_LEDE =
  'Paste a link or drop a screenshot. Halo reads its colours, paints a background to match and sets it in a clean browser frame.';

const SPANISH_HOME_LEDE =
  'Pega un enlace o suelta una captura. Halo lee sus colores, pinta un fondo a juego y la coloca en un marco de navegador limpio.';

const pages = [
  {
    path: '/',
    english: '/',
    spanish: '/es',
    locale: 'en_US',
    otherLocale: 'es_ES',
    title: 'Halo - Create a mockup',
    description: HOME_LEDE
  },
  {
    path: '/es',
    english: '/',
    spanish: '/es',
    locale: 'es_ES',
    otherLocale: 'en_US',
    title: 'Halo - Crear un mockup',
    description: SPANISH_HOME_LEDE
  },
  {
    path: '/legal-notice',
    english: '/legal-notice',
    spanish: '/es/aviso-legal',
    locale: 'en_US',
    otherLocale: 'es_ES',
    title: 'Legal notice - Halo',
    description:
      'Who runs Halo, what it is, where its source code lives and which law applies.'
  },
  {
    path: '/es/aviso-legal',
    english: '/legal-notice',
    spanish: '/es/aviso-legal',
    locale: 'es_ES',
    otherLocale: 'en_US',
    title: 'Aviso legal - Halo',
    description:
      'Quién gestiona Halo, qué es, dónde está su código fuente y qué ley se aplica.'
  },
  {
    path: '/privacy',
    english: '/privacy',
    spanish: '/es/privacidad',
    locale: 'en_US',
    otherLocale: 'es_ES',
    title: 'Privacy policy - Halo',
    description:
      'What Halo processes about you, why, who else receives it, what it keeps in your browser and your rights.'
  },
  {
    path: '/es/privacidad',
    english: '/privacy',
    spanish: '/es/privacidad',
    locale: 'es_ES',
    otherLocale: 'en_US',
    title: 'Política de privacidad - Halo',
    description:
      'Qué datos trata Halo sobre ti, para qué, quién más los recibe, qué guarda en tu navegador y tus derechos.'
  },
  {
    path: '/terms',
    english: '/terms',
    spanish: '/es/terminos',
    locale: 'en_US',
    otherLocale: 'es_ES',
    title: 'Terms of use - Halo',
    description: 'What Halo is, who runs it and the terms for using it.'
  },
  {
    path: '/es/terminos',
    english: '/terms',
    spanish: '/es/terminos',
    locale: 'es_ES',
    otherLocale: 'en_US',
    title: 'Términos de uso - Halo',
    description: 'Qué es Halo, quién lo gestiona y las condiciones para usarlo.'
  }
];

describe('page head', () => {
  it.each(pages)(
    'titles $path "$title" in the page and on share cards',
    async ({ path, title }) => {
      await mountApp(path);

      await vi.waitFor(() => {
        expect(document.title).toBe(title);
        expect(ogContents('og:title')).toEqual([title]);
        expect(namedContents('twitter:title')).toEqual([title]);
      });
    }
  );

  it.each(pages)(
    'describes $path the same in the page and on share cards',
    async ({ path, description }) => {
      await mountApp(path);

      await vi.waitFor(() => {
        expect(namedContents('description')).toEqual([description]);
        expect(ogContents('og:description')).toEqual([description]);
        expect(namedContents('twitter:description')).toEqual([description]);
      });
    }
  );

  it.each(pages)(
    "shows Halo's picture in a large share card of $path",
    async ({ path, title }) => {
      await mountApp(path);

      const picture = `${ORIGIN}/images/website.png`;
      await vi.waitFor(() => {
        expect(ogContents('og:image')).toEqual([picture]);
        expect(ogContents('og:image:type')).toEqual(['image/png']);
        expect(ogContents('og:image:width')).toEqual(['1200']);
        expect(ogContents('og:image:height')).toEqual(['630']);
        expect(ogContents('og:image:alt')).toEqual([title]);
        expect(namedContents('twitter:card')).toEqual(['summary_large_image']);
        expect(namedContents('twitter:image')).toEqual([picture]);
        expect(namedContents('twitter:image:alt')).toEqual([title]);
      });
    }
  );

  it.each(pages)(
    'names the site and its author on share cards of $path',
    async ({ path }) => {
      await mountApp(path);

      await vi.waitFor(() => {
        expect(ogContents('og:site_name')).toEqual(['Halo']);
        expect(ogContents('og:type')).toEqual(['website']);
        expect(namedContents('twitter:site')).toEqual(['@skuzow']);
        expect(namedContents('twitter:creator')).toEqual(['@skuzow']);
      });
    }
  );

  it.each(pages)(
    'names its language and the other one on share cards of $path',
    async ({ path, locale, otherLocale }) => {
      await mountApp(path);

      await vi.waitFor(() => {
        expect(ogContents('og:locale')).toEqual([locale]);
        expect(ogContents('og:locale:alternate')).toEqual([otherLocale]);
      });
    }
  );

  it.each(pages)(
    'gives $path one canonical address and its English, Spanish and default ones',
    async ({ path, english, spanish }) => {
      await mountApp(path);

      await vi.waitFor(() => {
        expect(canonicalLinks()).toEqual([`${ORIGIN}${path}`]);
        expect(ogContents('og:url')).toEqual([`${ORIGIN}${path}`]);
        expect(languageLinks().sort()).toEqual([
          ['en', `${ORIGIN}${english}`],
          ['es', `${ORIGIN}${spanish}`],
          ['x-default', `${ORIGIN}${english}`]
        ]);
      });
    }
  );

  it.each(pages)(
    'names the 32px ICO, the SVG and the Apple touch icon as the icons of $path',
    async ({ path }) => {
      await mountApp(path);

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

describe('editor head', () => {
  beforeEach(() => {
    imagesDecode();
    vi.mocked(readShot).mockResolvedValue(shotReading());
    vi.mocked(paintMockup).mockResolvedValue(true);
    vi.mocked(paintStyleThumbnail).mockResolvedValue();
  });

  it.each([
    {
      home: '/',
      path: '/editor',
      title: 'Mockup editor - Halo',
      description: HOME_LEDE
    },
    {
      home: '/es',
      path: '/es/editor',
      title: 'Editor de mockups - Halo',
      description: SPANISH_HOME_LEDE
    }
  ])(
    "titles $path, describes it with the home page's lede and gives it its own addresses",
    async ({ home, path, title, description }) => {
      await mountApp(home);
      await uploadFile(
        imageFile(),
        home === '/es' ? 'Crear un mockup' : undefined
      );
      await reachPath(path);

      await vi.waitFor(() => {
        expect(document.title).toBe(title);
        expect(ogContents('og:title')).toEqual([title]);
        expect(namedContents('description')).toEqual([description]);
        expect(canonicalLinks()).toEqual([`${ORIGIN}${path}`]);
        expect(ogContents('og:url')).toEqual([`${ORIGIN}${path}`]);
        expect(languageLinks().sort()).toEqual([
          ['en', `${ORIGIN}/editor`],
          ['es', `${ORIGIN}/es/editor`],
          ['x-default', `${ORIGIN}/editor`]
        ]);
      });
    }
  );
});

describe('icon and picture files', () => {
  it('serves /images/website.png as a 1200 × 630 PNG', async () => {
    expect(await pngSize(publicFile('/images/website.png'))).toEqual({
      width: 1200,
      height: 630
    });
  });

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
