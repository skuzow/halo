import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper, flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { detectSystemTheme } from './testing/systemTheme';

detectSystemTheme();

const preferenceAfterReload = () => {
  detectSystemTheme();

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

const drawingOf = (logo: DOMWrapper<Element>) => {
  const drawing = logo.find('svg');
  const width = Number(drawing.attributes('width'));
  const height = Number(drawing.attributes('height'));

  return { height, shape: width > height * 2 ? 'horizontal' : 'symbol' };
};

const languageSwitch = () =>
  new DOMWrapper(
    document.querySelector<HTMLElement>(
      'footer button[aria-haspopup="menu"][aria-label^="Lang"], footer button[aria-haspopup="menu"][aria-label^="Idioma"]'
    )
  );

const openLanguageMenu = async () => {
  (languageSwitch().element as HTMLElement).focus();
  await languageSwitch().trigger('keydown', { key: 'Enter' });
  await flushPromises();
};

const languageItems = () =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')].map(
    (item) => new DOMWrapper(item)
  );

const languageItem = (name: string) =>
  languageItems().find((item) => item.text().includes(name))!;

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
    'heads the page on %s with the horizontal logo, named Halo and linking to %s',
    async (route, home) => {
      const app = await mountApp(route);

      const logo = app.find('header a[aria-label="Halo"]');

      expect(logo.attributes('href')).toBe(home);
      expect(drawingOf(logo)).toEqual({ height: 28, shape: 'horizontal' });
      expect(logo.find('svg').attributes('aria-hidden')).toBe('true');
    }
  );

  it.each([
    ['/', '/'],
    ['/es', '/es']
  ])(
    'ends the page on %s with the symbol alone, named Halo and linking to %s',
    async (route, home) => {
      const app = await mountApp(route);

      const logo = app.find('footer a[aria-label="Halo"]');

      expect(logo.attributes('href')).toBe(home);
      expect(drawingOf(logo)).toEqual({ height: 24, shape: 'symbol' });
      expect(logo.find('svg').attributes('aria-hidden')).toBe('true');
    }
  );

  it('cuts each logo of a page with its own mask', async () => {
    await mountApp('/');

    const masks = [...document.querySelectorAll('mask')].map(({ id }) => id);
    const masked = [...document.querySelectorAll('[mask]')].map((shape) =>
      shape.getAttribute('mask')
    );

    expect(masks).toHaveLength(2);
    expect(new Set(masks).size).toBe(2);
    expect(masked).toEqual(masks.map((id) => `url(#${id})`));
  });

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

  describe('legal pages', () => {
    const translationNote =
      'This is a translation. If it differs from the Spanish version, the Spanish one prevails.';

    const sectionHeadings = () =>
      [...document.querySelectorAll('main h2[id]')].map((heading) => [
        heading.id,
        heading.textContent?.trim()
      ]);

    const linkNamed = (selector: string, label: string) =>
      links(selector).find((anchor) => anchor.text() === label);

    const english = {
      home: '/',
      open: 'Open Halo',
      switcher: 'Legal documents',
      translated: true
    };

    const spanish = {
      home: '/es',
      open: 'Abrir Halo',
      switcher: 'Documentos legales',
      translated: false
    };

    describe.each([
      {
        name: 'legal notice',
        versions: [
          {
            ...english,
            route: '/legal-notice',
            title: 'Legal notice',
            description:
              'Who runs Halo, what it is, where its source code lives and which law applies.',
            sections: [
              ['who-runs-halo', '01Who runs Halo'],
              ['what-halo-is', '02What Halo is'],
              ['source-code', '03Source code'],
              ['captured-pages', '04Captured pages'],
              ['applicable-law', '05Applicable law']
            ]
          },
          {
            ...spanish,
            route: '/es/aviso-legal',
            title: 'Aviso legal',
            description:
              'Quién gestiona Halo, qué es, dónde está su código fuente y qué ley se aplica.',
            sections: [
              ['quien-gestiona-halo', '01Quién gestiona Halo'],
              ['que-es-halo', '02Qué es Halo'],
              ['codigo-fuente', '03Código fuente'],
              ['paginas-capturadas', '04Páginas capturadas'],
              ['ley-aplicable', '05Ley aplicable']
            ]
          }
        ]
      },
      {
        name: 'privacy policy',
        versions: [
          {
            ...english,
            route: '/privacy',
            title: 'Privacy policy',
            description:
              'What Halo processes about you, why, who else receives it, what it keeps in your browser and your rights.',
            sections: [
              ['who-i-am', '01Who I am'],
              ['what-i-process-and-why', '02What I process and why'],
              ['legal-bases', '03Legal bases'],
              ['cookies-and-browser-storage', '04Cookies and browser storage'],
              ['who-else-receives-data', '05Who else receives data'],
              ['how-long-i-keep-it', '06How long I keep it'],
              ['your-rights', '07Your rights'],
              ['changes', '08Changes']
            ]
          },
          {
            ...spanish,
            route: '/es/privacidad',
            title: 'Política de privacidad',
            description:
              'Qué datos trata Halo sobre ti, para qué, quién más los recibe, qué guarda en tu navegador y tus derechos.',
            sections: [
              ['quien-soy', '01Quién soy'],
              ['que-datos-trato-y-para-que', '02Qué datos trato y para qué'],
              ['bases-legales', '03Bases legales'],
              [
                'cookies-y-almacenamiento-del-navegador',
                '04Cookies y almacenamiento del navegador'
              ],
              ['quien-mas-recibe-datos', '05Quién más recibe datos'],
              ['cuanto-tiempo-los-conservo', '06Cuánto tiempo los conservo'],
              ['tus-derechos', '07Tus derechos'],
              ['cambios', '08Cambios']
            ]
          }
        ]
      },
      {
        name: 'terms of use',
        versions: [
          {
            ...english,
            route: '/terms',
            title: 'Terms of use',
            description:
              'What Halo is, who runs it and the terms for using it.',
            sections: [
              [
                'what-halo-is-and-who-runs-it',
                '01What Halo is and who runs it'
              ],
              ['accepting-these-terms', '02Accepting these terms'],
              ['what-you-may-capture', '03What you may capture'],
              ['what-is-not-allowed', '04What is not allowed'],
              ['reporting-abuse', '05Reporting abuse'],
              ['no-guarantees', '06No guarantees'],
              ['changes', '07Changes'],
              ['law-and-courts', '08Law and courts']
            ]
          },
          {
            ...spanish,
            route: '/es/terminos',
            title: 'Términos de uso',
            description:
              'Qué es Halo, quién lo gestiona y las condiciones para usarlo.',
            sections: [
              [
                'que-es-halo-y-quien-lo-gestiona',
                '01Qué es Halo y quién lo gestiona'
              ],
              [
                'aceptacion-de-estos-terminos',
                '02Aceptación de estos términos'
              ],
              ['que-puedes-capturar', '03Qué puedes capturar'],
              ['que-no-esta-permitido', '04Qué no está permitido'],
              ['como-avisar-de-un-abuso', '05Cómo avisar de un abuso'],
              ['sin-garantias', '06Sin garantías'],
              ['cambios', '07Cambios'],
              ['ley-y-tribunales', '08Ley y tribunales']
            ]
          }
        ]
      }
    ])('$name', ({ versions }) => {
      const [englishVersion, spanishVersion] = versions;

      it.each(versions)(
        'renders $route with its title and numbered sections',
        async ({ route, title, sections }) => {
          const app = await mountApp(route);

          expect(app.find('main h1').text()).toBe(title);
          expect(sectionHeadings()).toEqual(sections);
        }
      );

      it.each(versions)(
        'shows the bordered header with $open linking to $home on $route',
        async ({ route, open, home }) => {
          const app = await mountApp(route);

          const header = app.find('header');

          expect(header.classes()).toContain('border-b');
          expect(linkNamed('header a', open)?.attributes('href')).toBe(home);
          expect(app.find('footer').exists()).toBe(true);
        }
      );

      it('renders the same number of sections in English and Spanish', async () => {
        await mountApp(englishVersion!.route);
        const englishSections = sectionHeadings().length;
        mounted?.unmount();
        document.body.innerHTML = '';

        await mountApp(spanishVersion!.route);

        expect(englishSections).toBeGreaterThan(0);
        expect(sectionHeadings()).toHaveLength(englishSections);
      });

      it.each(versions)(
        'shows the translation note on $route: $translated',
        async ({ route, translated }) => {
          const app = await mountApp(route);

          expect(app.find('main').text().includes(translationNote)).toBe(
            translated
          );
        }
      );

      it.each(versions)(
        'sets the page title and description on $route',
        async ({ route, title, description }) => {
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
        [englishVersion!.route, 'Español', spanishVersion!.route],
        [spanishVersion!.route, 'English', englishVersion!.route]
      ])(
        'moves %s to %s at %s with the language switch',
        async (route, name, target) => {
          await mountApp(route);
          await openLanguageMenu();

          await languageItem(name).trigger('click');

          await vi.waitFor(() => expect(useRoute().path).toBe(target));
        }
      );

      it.each(versions)(
        'marks $title as current in the footer and the switcher on $route',
        async ({ route, title, switcher }) => {
          await mountApp(route);

          const switcherLinks = `main nav[aria-label="${switcher}"] a`;

          for (const link of [
            linkNamed('footer nav a', title),
            linkNamed(switcherLinks, title)
          ]) {
            expect(link?.attributes('href')).toBe(route);
            expect(link?.attributes('aria-current')).toBe('page');
          }
          expect(
            links(switcherLinks)
              .filter((link) => link.attributes('aria-current'))
              .map((link) => link.text())
          ).toEqual([title]);
        }
      );

      it.each(versions)(
        'links the footer on $home to the $title at $route',
        async ({ home, title, route }) => {
          await mountApp(home);

          const link = linkNamed('footer nav a', title);

          expect(link?.attributes('href')).toBe(route);
          expect(link?.attributes('aria-current')).toBeUndefined();
        }
      );
    });

    it.each([
      ['/legal-notice', 'Last updated: December 16, 2026'],
      ['/es/aviso-legal', 'Última actualización: 16 de diciembre de 2026']
    ])('dates %s for its locale', async (route, updated) => {
      const app = await mountApp(route);

      const time = app.find('main time');

      expect(time.attributes('datetime')).toBe('2026-12-16');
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
          '04Captured pages',
          '05Applicable law'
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
          '04Páginas capturadas',
          '05Ley aplicable'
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

    const scrollableTable = (caption: string) => {
      const table = [
        ...document.querySelectorAll<HTMLTableElement>('main table')
      ].find((candidate) => candidate.caption?.textContent?.trim() === caption);
      const region = table?.closest('[role="region"][tabindex="0"]');
      const regionName = document.getElementById(
        region?.getAttribute('aria-labelledby') ?? ''
      );

      return regionName === table?.caption ? table : undefined;
    };

    const tableRows = (caption: string) =>
      [...(scrollableTable(caption)?.querySelectorAll('tbody tr') ?? [])].map(
        (row) =>
          [...row.querySelectorAll('td')].map((cell) =>
            cell.textContent?.trim()
          )
      );

    it.each([
      [
        '/privacy',
        'Cookies and browser storage',
        [
          [
            'i18n_redirected',
            'Remembers your language (en or es)',
            'On your first visit and when you switch language',
            '1 year'
          ],
          [
            'nuxt-color-mode',
            'Remembers the theme (system, light or dark)',
            'On your first visit and when you switch theme',
            'Until you delete it'
          ]
        ]
      ],
      [
        '/es/privacidad',
        'Cookies y almacenamiento del navegador',
        [
          [
            'i18n_redirected',
            'Recuerda tu idioma (en o es)',
            'En la primera visita y al cambiar de idioma',
            '1 año'
          ],
          [
            'nuxt-color-mode',
            'Recuerda el tema (system, light o dark)',
            'En la primera visita y al cambiar de tema',
            'Hasta que la borres'
          ]
        ]
      ]
    ])(
      'lists exactly the browser storage in a scrollable table on %s',
      async (route, caption, rows) => {
        const app = await mountApp(route);

        expect(tableRows(caption)).toEqual(rows);
        expect(app.find('main').text()).not.toMatch(/halo-theme|halo-locale/);
      }
    );

    it.each([
      [
        '/privacy',
        'Who else receives data',
        [
          ['Cloudflare, Inc.', 'US and global', 'EU-US Data Privacy Framework'],
          ['Proton AG', 'Switzerland', 'EU adequacy decision']
        ]
      ],
      [
        '/es/privacidad',
        'Quién más recibe datos',
        [
          [
            'Cloudflare, Inc.',
            'EE. UU. y global',
            'Marco de Privacidad de Datos UE-EE. UU.'
          ],
          ['Proton AG', 'Suiza', 'Decisión de adecuación de la UE']
        ]
      ]
    ])(
      'names the recipients with their location and safeguard on %s',
      async (route, caption, recipients) => {
        await mountApp(route);

        expect(
          tableRows(caption).map(([recipient, , where, safeguard]) => [
            recipient,
            where,
            safeguard
          ])
        ).toEqual(recipients);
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

  it.each([
    ['/', 'Language: English'],
    ['/es', 'Idioma: Español']
  ])('names the language switch on %s', async (route, name) => {
    await mountApp(route);

    expect(languageSwitch().attributes('aria-label')).toBe(name);
  });

  it('lists each language in its own name, lang and code', async () => {
    await mountApp('/');
    await openLanguageMenu();

    const items = languageItems();

    expect(items.map((item) => item.find('[lang]').attributes('lang'))).toEqual(
      ['en', 'es']
    );
    expect(items.map((item) => item.text())).toEqual([
      'EnglishEN',
      'EspañolES'
    ]);
    expect(languageItem('English').attributes('aria-checked')).toBe('true');
  });

  it.each([
    ['/', 'Español', '/es', 'es'],
    ['/es', 'English', '/', 'en']
  ])(
    'switches %s to %s at %s and remembers it in the i18n_redirected cookie',
    async (route, name, target, code) => {
      await mountApp(route);
      await openLanguageMenu();

      await languageItem(name).trigger('click');

      await vi.waitFor(() => expect(useRoute().path).toBe(target));
      expect(useNuxtApp().$i18n.locale.value).toBe(code);
      expect(useCookie('i18n_redirected').value).toBe(code);
      expect(localStorage.length).toBe(0);
    }
  );

  it('moves with the arrow keys, chooses with Enter', async () => {
    await mountApp('/');
    await openLanguageMenu();

    expect(document.activeElement).toBe(languageItem('English').element);

    await languageItem('English').trigger('keydown', { key: 'ArrowDown' });
    expect(document.activeElement).toBe(languageItem('Español').element);

    await languageItem('Español').trigger('keydown', { key: 'Enter' });

    await vi.waitFor(() => expect(useRoute().path).toBe('/es'));
  });

  it('closes with Esc and returns focus to the trigger', async () => {
    await mountApp('/');
    await openLanguageMenu();

    await languageItem('English').trigger('keydown', { key: 'Escape' });
    await flushPromises();

    await vi.waitFor(() => {
      expect(languageItems()).toHaveLength(0);
      expect(document.activeElement).toBe(languageSwitch().element);
    });
  });
});
