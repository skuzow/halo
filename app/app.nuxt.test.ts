import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { script as colorModeScript } from '#build/color-mode-options.mjs';

const runColorModeScriptInBrowserPreferringLight = () => {
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: /prefers-color-scheme:\s*light/.test(media),
    addEventListener: () => {},
    removeEventListener: () => {}
  }));
  new Function(colorModeScript)();
};

runColorModeScriptInBrowserPreferringLight();

const preferenceAfterReload = () => {
  runColorModeScriptInBrowserPreferringLight();

  return (window as { __NUXT_COLOR_MODE__?: { preference: string } })
    .__NUXT_COLOR_MODE__?.preference;
};

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountApp = async (route: string) => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });

  return mounted;
};

const themeSwitch = (label: string) =>
  new DOMWrapper(document.querySelector(`footer [aria-label="${label}"]`));

const themeItem = (name: string) =>
  new DOMWrapper(
    document.querySelector<HTMLElement>(`footer button[aria-label="${name}"]`)
  );

const links = (selector: string) =>
  [...document.querySelectorAll(selector)].map((link) => new DOMWrapper(link));

afterEach(() => {
  useColorMode().preference = 'system';
  localStorage.clear();
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

describe('app', () => {
  it('mounts the blank page', async () => {
    const app = await mountApp('/');

    expect(app.find('main').exists()).toBe(true);
  });

  it.each([
    ['/', '/'],
    ['/es', '/es']
  ])(
    'renders the header and footer on %s with the logo linking to %s',
    async (route, home) => {
      const app = await mountApp(route);

      expect(app.find('header a').attributes('href')).toBe(home);
      expect(app.find('footer').exists()).toBe(true);
    }
  );

  it.each(['/', '/es'])(
    'keeps the plain header with only the logo on %s',
    async (route) => {
      const app = await mountApp(route);

      expect(app.find('header').classes()).not.toContain('border-b');
      expect(app.findAll('header a')).toHaveLength(1);
    }
  );

  it.each([
    ['/', 'Halo on GitHub'],
    ['/es', 'Halo en GitHub']
  ])(
    'links the footer on %s to the public repo and shows the copyright',
    async (route, githubName) => {
      const app = await mountApp(route);

      const github = app.find(`footer a[aria-label="${githubName}"]`);

      expect(github.attributes('href')).toBe('https://github.com/skuzow/halo');
      expect(app.find('footer').text()).toMatch(/© \d{4} Halo/);
    }
  );

  it('follows a light system with no stored preference', async () => {
    await mountApp('/');

    expect(useColorMode().preference).toBe('system');
    expect(useColorMode().value).toBe('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);
  });

  it.each([
    ['light', 'Light theme'],
    ['dark', 'Dark theme'],
    ['system', 'System theme']
  ])(
    'keeps the %s theme chosen in the theme switch across a reload',
    async (theme, name) => {
      await mountApp('/');

      await themeItem(name).trigger('click');

      expect(useColorMode().preference).toBe(theme);
      expect(themeItem(name).attributes('aria-pressed')).toBe('true');
      expect(preferenceAfterReload()).toBe(theme);
    }
  );

  it.each([
    ['/', 'Theme', ['System theme', 'Light theme', 'Dark theme']],
    ['/es', 'Tema', ['Tema del sistema', 'Tema claro', 'Tema oscuro']]
  ])(
    'names the theme switch and its items on %s',
    async (route, label, names) => {
      await mountApp(route);

      const items = themeSwitch(label).findAll('button');

      expect(items.map((item) => item.attributes('aria-label'))).toEqual(names);
    }
  );

  it('moves between theme items with the arrow keys', async () => {
    await mountApp('/');

    const system = themeItem('System theme');
    (system.element as HTMLElement).focus();
    await system.trigger('keydown', { key: 'ArrowRight' });

    expect(document.activeElement).toBe(themeItem('Light theme').element);
  });

  describe('legal notice', () => {
    const translationNote =
      'This is a translation. If it differs from the Spanish version, the Spanish one prevails.';

    const sectionHeadings = () =>
      [...document.querySelectorAll('main h2[id]')].map((heading) => [
        heading.id,
        heading.textContent?.trim()
      ]);

    it.each([
      [
        '/legal-notice',
        'Legal notice',
        [
          ['who-runs-halo', '01Who runs Halo'],
          ['what-halo-is', '02What Halo is'],
          ['source-code', '03Source code'],
          ['applicable-law', '04Applicable law']
        ]
      ],
      [
        '/es/aviso-legal',
        'Aviso legal',
        [
          ['quien-gestiona-halo', '01Quién gestiona Halo'],
          ['que-es-halo', '02Qué es Halo'],
          ['codigo-fuente', '03Código fuente'],
          ['ley-aplicable', '04Ley aplicable']
        ]
      ]
    ])(
      'renders %s with its title and numbered sections',
      async (route, title, sections) => {
        const app = await mountApp(route);

        expect(app.find('main h1').text()).toBe(title);
        expect(sectionHeadings()).toEqual(sections);
      }
    );

    it('renders the same number of sections in English and Spanish', async () => {
      await mountApp('/legal-notice');
      const english = sectionHeadings().length;
      mounted?.unmount();
      document.body.innerHTML = '';

      await mountApp('/es/aviso-legal');

      expect(english).toBeGreaterThan(0);
      expect(sectionHeadings()).toHaveLength(english);
    });

    it.each([
      ['/legal-notice', true],
      ['/es/aviso-legal', false]
    ])('shows the translation note on %s: %s', async (route, shown) => {
      const app = await mountApp(route);

      expect(app.find('main').text().includes(translationNote)).toBe(shown);
    });

    it.each([
      ['/legal-notice', 'Last updated: December 7, 2026'],
      ['/es/aviso-legal', 'Última actualización: 7 de diciembre de 2026']
    ])('dates %s for its locale', async (route, updated) => {
      const app = await mountApp(route);

      const time = app.find('main time');

      expect(time.attributes('datetime')).toBe('2026-12-07');
      expect(time.element.parentElement?.textContent?.trim()).toBe(updated);
    });

    it.each([
      [
        '/legal-notice',
        'On this page',
        'Link to this section',
        [
          '01Who runs Halo',
          '02What Halo is',
          '03Source code',
          '04Applicable law'
        ]
      ],
      [
        '/es/aviso-legal',
        'En esta página',
        'Enlace a esta sección',
        [
          '01Quién gestiona Halo',
          '02Qué es Halo',
          '03Código fuente',
          '04Ley aplicable'
        ]
      ]
    ])(
      'links every section of %s from its heading and the rail',
      async (route, rail, anchor, entries) => {
        await mountApp(route);

        const ids = sectionHeadings().map(([id]) => `#${id}`);
        const railLinks = links(`nav[aria-label="${rail}"] a`);
        const anchors = links(`main h2 a[aria-label="${anchor}"]`);

        expect(railLinks.map((link) => link.text().replace(/\s+/, ''))).toEqual(
          entries
        );
        expect(railLinks.map((link) => link.attributes('href'))).toEqual(ids);
        expect(anchors.map((link) => link.attributes('href'))).toEqual(ids);
      }
    );

    it('marks the rail entry of a section once it is chosen', async () => {
      const app = await mountApp('/legal-notice');

      const entry = app.find(
        'nav[aria-label="On this page"] a[href="#source-code"]'
      );
      await entry.trigger('click');

      expect(entry.attributes('aria-current')).toBe('location');
    });

    it.each([
      [
        '/legal-notice',
        'Legal notice',
        'Who runs Halo, what it is, where its source code lives and which law applies.'
      ],
      [
        '/es/aviso-legal',
        'Aviso legal',
        'Quién gestiona Halo, qué es, dónde está su código fuente y qué ley se aplica.'
      ]
    ])(
      'sets the page title and description on %s',
      async (route, title, description) => {
        await mountApp(route);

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

    it.each([
      ['/legal-notice', 'es', '/es/aviso-legal'],
      ['/es/aviso-legal', 'en', '/legal-notice']
    ])('switches %s to the %s locale at %s', async (route, locale, target) => {
      await mountApp(route);

      expect(useSwitchLocalePath()(locale as 'en' | 'es')).toBe(target);
    });

    it.each([
      ['/', 'Legal notice', '/legal-notice', undefined],
      ['/es', 'Aviso legal', '/es/aviso-legal', undefined],
      ['/legal-notice', 'Legal notice', '/legal-notice', 'page'],
      ['/es/aviso-legal', 'Aviso legal', '/es/aviso-legal', 'page']
    ])(
      'links the footer on %s to the %s at %s',
      async (route, label, href, current) => {
        await mountApp(route);

        const link = links('footer nav a').find(
          (anchor) => anchor.text() === label
        );

        expect(link?.attributes('href')).toBe(href);
        expect(link?.attributes('aria-current')).toBe(current);
      }
    );
  });

  it.each([
    ['/', 'en', 'en-US'],
    ['/es', 'es', 'es-ES']
  ])('resolves %s to the %s locale', async (route, code, language) => {
    await mountApp(route);

    const { $i18n } = useNuxtApp();

    expect($i18n.locale.value).toBe(code);
    expect($i18n.localeProperties.value.language).toBe(language);
  });
});
