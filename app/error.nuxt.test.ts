import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ErrorPage from './error.vue';
import {
  canonicalLinks,
  languageLinks,
  namedContents,
  ogContents
} from './testing/head';
import { drawNotFoundShot } from '#layers/mockup/app/utils/drawNotFoundShot';
import {
  paintMockup,
  stopPainting
} from '#layers/mockup/app/utils/paintMockup';
import { exportMockupPng } from '#layers/mockup/app/utils/exportMockupPng';

vi.mock(import('#layers/mockup/app/utils/drawNotFoundShot'), () => ({
  drawNotFoundShot: vi.fn()
}));

vi.mock(import('#layers/mockup/app/utils/paintMockup'), () => ({
  paintMockup: vi.fn(),
  paintStyleThumbnail: vi.fn(),
  stopPainting: vi.fn()
}));

vi.mock(import('#layers/mockup/app/utils/exportMockupPng'), () => ({
  exportMockupPng: vi.fn()
}));

const DRAWN_SHOT_SIZE = { width: 1824, height: 892 };

const drawnShot = () =>
  ({ ...DRAWN_SHOT_SIZE, close: vi.fn() }) as unknown as ImageBitmap;

beforeEach(() => {
  vi.mocked(drawNotFoundShot).mockImplementation(async () => drawnShot());
  vi.mocked(paintMockup).mockResolvedValue(true);
  vi.mocked(exportMockupPng).mockResolvedValue();
});

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountErrorPage = async (
  status: number,
  route: string,
  message?: string
) => {
  mounted = await mountSuspended(ErrorPage, {
    props: { error: createError({ status, message }) },
    route,
    attachTo: document.body
  });

  return mounted;
};

const exportButton = (page: Awaited<ReturnType<typeof mountSuspended>>) =>
  page.find('main [role="toolbar"] button');

const exportStatus = (page: Awaited<ReturnType<typeof mountSuspended>>) =>
  page.find('main output[aria-live="polite"]');

afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

describe('error page', () => {
  it.each([
    [
      '/typo',
      'Lost, but nicely framed',
      "This page doesn't exist. Here's a mockup of it anyway.",
      'A mockup of localhost:3000/typo: 404, page not found'
    ],
    [
      '/es/typo',
      'Perdida, pero bien enmarcada',
      'Esta página no existe. Aquí tienes un mockup de ella.',
      'Un mockup de localhost:3000/es/typo: 404, página no encontrada'
    ]
  ])(
    'shows the missing page as a Mockup at %s',
    async (route, hero, lede, stageLabel) => {
      const page = await mountErrorPage(404, route);

      expect(page.find('main h1').text()).toBe(hero);
      expect(page.find('main').text()).toContain(lede);
      expect(page.find('main svg[role="img"]').attributes('aria-label')).toBe(
        stageLabel
      );
    }
  );

  it.each([
    ['/typo?ref=mail#top', 'localhost:3000/typo'],
    ['/es/typo?ref=mail#top', 'localhost:3000/es/typo']
  ])(
    'paints the Mockup of %s at the OG Canvas times 2 with the fixed Look',
    async (route, address) => {
      const page = await mountErrorPage(404, route);
      await flushPromises();

      expect(paintMockup).toHaveBeenLastCalledWith(
        page.find('main canvas').element,
        {
          look: {
            canvas: 'og',
            style: 'glow',
            accent: 2,
            frame: 'dark',
            address,
            padding: 12,
            radius: 12,
            shadow: 'medium'
          },
          shot: expect.objectContaining({
            ...DRAWN_SHOT_SIZE,
            palette: ['#0a0d1a', '#2b3a7a', '#4c62c4', '#1a2350']
          }),
          width: 2400,
          height: 1260
        }
      );
    }
  );

  it('stops painting the stage and closes the drawn Shot once the page closes', async () => {
    const image = drawnShot();
    vi.mocked(drawNotFoundShot).mockResolvedValue(image);
    const page = await mountErrorPage(404, '/typo');
    await flushPromises();
    const stage = page.find('main canvas').element;

    page.unmount();
    mounted = undefined;

    expect(stopPainting).toHaveBeenCalledWith(stage);
    expect(image.close).toHaveBeenCalled();
  });

  it.each([
    [
      'saves',
      (save: PromiseWithResolvers<undefined>) => save.resolve(undefined)
    ],
    [
      'fails',
      (save: PromiseWithResolvers<undefined>) =>
        save.reject(new Error('Quota exceeded'))
    ]
  ])(
    'keeps the drawn Shot open until an Export in progress %s once the page closes',
    async (_outcome, settle) => {
      const image = drawnShot();
      vi.mocked(drawNotFoundShot).mockResolvedValue(image);
      const save = Promise.withResolvers<undefined>();
      vi.mocked(exportMockupPng).mockReturnValue(save.promise);
      const page = await mountErrorPage(404, '/typo');
      await flushPromises();
      await exportButton(page).trigger('click');

      page.unmount();
      mounted = undefined;

      expect(image.close).not.toHaveBeenCalled();

      settle(save);
      await flushPromises();

      expect(image.close).toHaveBeenCalled();
    }
  );

  it.each([
    ['/typo', 'localhost:3000/typo'],
    ['/es/typo', 'localhost:3000/es/typo']
  ])(
    'exports the Mockup of %s as halo-404.png at 2400 × 1260 with the stage Look',
    async (route, address) => {
      const page = await mountErrorPage(404, route);
      await flushPromises();

      await exportButton(page).trigger('click');
      await flushPromises();

      expect(exportMockupPng).toHaveBeenCalledOnce();
      expect(exportMockupPng).toHaveBeenCalledWith(
        {
          look: expect.objectContaining({
            canvas: 'og',
            style: 'glow',
            frame: 'dark',
            address
          }),
          shot: expect.objectContaining({
            palette: ['#0a0d1a', '#2b3a7a', '#4c62c4', '#1a2350']
          }),
          width: 2400,
          height: 1260
        },
        'halo-404.png'
      );
    }
  );

  it.each([
    ['/typo', 'Rendering…', 'Saved halo-404.png.'],
    ['/es/typo', 'Renderizando…', 'Se guardó halo-404.png.']
  ])(
    'says the Export at %s is %s and then %s once it saves',
    async (route, rendering, saved) => {
      const save = Promise.withResolvers<undefined>();
      vi.mocked(exportMockupPng).mockReturnValue(save.promise);
      const page = await mountErrorPage(404, route);
      await flushPromises();

      await exportButton(page).trigger('click');

      expect(exportStatus(page).text()).toBe(rendering);

      save.resolve(undefined);
      await flushPromises();

      expect(exportStatus(page).text()).toBe(saved);
    }
  );

  it.each([
    ['/typo', "Couldn't save the image. Try again."],
    ['/es/typo', 'No se pudo guardar la imagen. Inténtalo de nuevo.']
  ])(
    'says the Export at %s failed with %s when the save rejects',
    async (route, failed) => {
      vi.mocked(exportMockupPng).mockRejectedValue(new Error('Quota exceeded'));
      const page = await mountErrorPage(404, route);
      await flushPromises();

      await exportButton(page).trigger('click');
      await flushPromises();

      expect(exportStatus(page).text()).toBe(failed);
    }
  );

  it('keeps Download PNG disabled until the stage has painted', async () => {
    const painted = Promise.withResolvers<boolean>();
    vi.mocked(paintMockup).mockReturnValue(painted.promise);
    const page = await mountErrorPage(404, '/typo');
    await flushPromises();

    expect(exportButton(page).attributes('disabled')).toBeDefined();

    painted.resolve(true);
    await flushPromises();

    expect(exportButton(page).attributes('disabled')).toBeUndefined();
  });

  it('disables Download PNG while an Export is in progress', async () => {
    const save = Promise.withResolvers<undefined>();
    vi.mocked(exportMockupPng).mockReturnValue(save.promise);
    const page = await mountErrorPage(404, '/typo');
    await flushPromises();

    await exportButton(page).trigger('click');

    expect(exportButton(page).attributes('disabled')).toBeDefined();

    save.resolve(undefined);
    await flushPromises();

    expect(exportButton(page).attributes('disabled')).toBeUndefined();
  });

  it.each([
    ['/typo', 'Open Halo', '/'],
    ['/es/typo', 'Abrir Halo', '/es']
  ])(
    'offers %s in the Toolbar as %s to the home page at %s',
    async (route, label, home) => {
      const page = await mountErrorPage(404, route);

      const toolbar = page.find('main [role="toolbar"]');
      const openHalo = toolbar.find('a');

      expect(toolbar.text()).toContain('2400 × 1260');
      expect(openHalo.text()).toBe(label);
      expect(openHalo.attributes('href')).toBe(home);
    }
  );

  it.each([
    [
      500,
      '/',
      'Something went wrong',
      'An unexpected error occurred. Please try again later.',
      'Back home',
      '/'
    ],
    [
      403,
      '/',
      'Something went wrong',
      'An unexpected error occurred. Please try again later.',
      'Back home',
      '/'
    ],
    [
      500,
      '/es',
      'Algo salió mal',
      'Ha ocurrido un error inesperado. Inténtalo de nuevo más tarde.',
      'Volver al inicio',
      '/es'
    ],
    [
      403,
      '/es/private',
      'Algo salió mal',
      'Ha ocurrido un error inesperado. Inténtalo de nuevo más tarde.',
      'Volver al inicio',
      '/es'
    ]
  ])(
    'shows the generic page of a %i at %s with its status, hero, lede and one way home, hiding the error message',
    async (status, route, hero, lede, home, homeHref) => {
      const page = await mountErrorPage(
        status,
        route,
        'Cannot read db of undefined'
      );
      const main = page.find('main');

      expect(main.text()).toContain(String(status));
      expect(page.find('h1').text()).toBe(hero);
      expect(main.text()).toContain(lede);
      expect(main.findAll('a')).toHaveLength(1);
      expect(main.find('a').text()).toBe(home);
      expect(main.find('a').attributes('href')).toBe(homeHref);
      expect(page.text()).not.toContain('Cannot read db of undefined');
    }
  );

  it.each([
    ['/typo', 'Open Halo', '/'],
    ['/es/typo', 'Abrir Halo', '/es']
  ])(
    'uses the bordered header at %s with %s linking to %s',
    async (route, label, home) => {
      const page = await mountErrorPage(404, route);

      const header = page.find('header');
      const openHalo = header.find('nav a');

      expect(header.classes()).toContain('border-b');
      expect(openHalo.text()).toBe(label);
      expect(openHalo.attributes('href')).toBe(home);
      expect(page.find('footer').exists()).toBe(true);
    }
  );

  it.each([
    [
      404,
      '/typo',
      'en_US',
      'Page not found - Halo',
      "The page you're looking for doesn't exist."
    ],
    [
      404,
      '/es/typo',
      'es_ES',
      'Página no encontrada - Halo',
      'La página que buscas no existe.'
    ],
    [
      500,
      '/',
      'en_US',
      'Something went wrong - Halo',
      'An unexpected error occurred. Please try again later.'
    ],
    [
      500,
      '/es',
      'es_ES',
      'Algo salió mal - Halo',
      'Ha ocurrido un error inesperado. Inténtalo de nuevo más tarde.'
    ]
  ])(
    'names Halo on the share card of a %i at %s, without an address of its own',
    async (status, route, locale, title, description) => {
      await mountErrorPage(status, route);

      await vi.waitFor(() => {
        expect(document.title).toBe(title);
        expect(ogContents('og:title')).toEqual([title]);
        expect(namedContents('twitter:title')).toEqual([title]);
        expect(namedContents('description')).toEqual([description]);
        expect(ogContents('og:description')).toEqual([description]);
        expect(namedContents('twitter:description')).toEqual([description]);
        expect(ogContents('og:image')).toEqual([
          'https://halo.skuzow.com/images/website.png'
        ]);
        expect(ogContents('og:image:alt')).toEqual([title]);
        expect(ogContents('og:site_name')).toEqual(['Halo']);
        expect(ogContents('og:locale')).toEqual([locale]);
      });
      expect(canonicalLinks()).toEqual([]);
      expect(ogContents('og:url')).toEqual([]);
      expect(languageLinks()).toEqual([]);
    }
  );

  it('uses the bordered header when the broken address is the home page', async () => {
    const page = await mountErrorPage(500, '/');

    expect(page.find('header').classes()).toContain('border-b');
    expect(page.find('header').text()).toContain('Open Halo');
  });
});
