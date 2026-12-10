import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ErrorPage from './error.vue';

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
  it('shows the English not-found variant and links home at an unprefixed path', async () => {
    const page = await mountErrorPage(404, '/typo');

    expect(page.find('main').text()).toContain('404');
    expect(page.find('h1').text()).toBe('Page not found');
    expect(page.find('main').text()).toContain(
      "The page you're looking for doesn't exist."
    );
    expect(page.find('main a').text()).toBe('Back home');
    expect(page.find('main a').attributes('href')).toBe('/');
  });

  it('shows the Spanish not-found variant and links to the Spanish home at a Spanish path', async () => {
    const page = await mountErrorPage(404, '/es/typo');

    expect(page.find('main').text()).toContain('404');
    expect(page.find('h1').text()).toBe('Página no encontrada');
    expect(page.find('main').text()).toContain(
      'La página que buscas no existe.'
    );
    expect(page.find('main a').text()).toBe('Volver al inicio');
    expect(page.find('main a').attributes('href')).toBe('/es');
  });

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
