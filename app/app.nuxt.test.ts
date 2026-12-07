import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper, flushPromises } from '@vue/test-utils';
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
