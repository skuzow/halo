import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ErrorPage from './error.vue';
import { drawNotFoundShot } from '#layers/mockup/app/utils/drawNotFoundShot';
import {
  paintMockup,
  stopPainting
} from '#layers/mockup/app/utils/paintMockup';

vi.mock(import('#layers/mockup/app/utils/drawNotFoundShot'), () => ({
  drawNotFoundShot: vi.fn()
}));

vi.mock(import('#layers/mockup/app/utils/paintMockup'), () => ({
  paintMockup: vi.fn(),
  paintStyleThumbnail: vi.fn(),
  stopPainting: vi.fn()
}));

const DRAWN_SHOT_SIZE = { width: 1824, height: 892 };

const drawnShot = () =>
  ({ ...DRAWN_SHOT_SIZE, close: vi.fn() }) as unknown as ImageBitmap;

beforeEach(() => {
  vi.mocked(drawNotFoundShot).mockImplementation(async () => drawnShot());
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
      expect(
        page.find('main canvas[role="img"]').attributes('aria-label')
      ).toBe(stageLabel);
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
        page.find('main canvas[role="img"]').element,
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
    const stage = page.find('main canvas[role="img"]').element;

    page.unmount();
    mounted = undefined;

    expect(stopPainting).toHaveBeenCalledWith(stage);
    expect(image.close).toHaveBeenCalled();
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
      'Page not found',
      "The page you're looking for doesn't exist."
    ],
    [
      404,
      '/es/typo',
      'Página no encontrada',
      'La página que buscas no existe.'
    ],
    [
      500,
      '/',
      'Something went wrong',
      'An unexpected error occurred. Please try again later.'
    ],
    [
      500,
      '/es',
      'Algo salió mal',
      'Ha ocurrido un error inesperado. Inténtalo de nuevo más tarde.'
    ]
  ])(
    'sets the page title and description of a %i at %s',
    async (status, route, title, description) => {
      await mountErrorPage(status, route);

      await vi.waitFor(() => {
        expect(document.title).toContain(title);
        expect(
          document
            .querySelector('meta[name="description"]')
            ?.getAttribute('content')
        ).toBe(description);
      });
    }
  );

  it('uses the bordered header when the broken address is the home page', async () => {
    const page = await mountErrorPage(500, '/');

    expect(page.find('header').classes()).toContain('border-b');
    expect(page.find('header').text()).toContain('Open Halo');
  });
});
