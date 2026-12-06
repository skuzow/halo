import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { script as colorModeScript } from '#build/color-mode-options.mjs';

const runColorModeScriptInBrowserWithoutColorScheme = () => {
  vi.stubGlobal('matchMedia', (media: string) => ({
    media: 'not all',
    matches: false,
    query: media,
    addEventListener: () => {},
    removeEventListener: () => {}
  }));
  new Function(colorModeScript)();
};

runColorModeScriptInBrowserWithoutColorScheme();

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountApp = async (route: string) => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });

  return mounted;
};

afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

describe('app', () => {
  it('mounts the blank page', async () => {
    const app = await mountApp('/');

    expect(app.find('main').exists()).toBe(true);
  });

  it('falls back to the dark colour mode with no stored or system preference', async () => {
    await mountApp('/');

    expect(useColorMode().value).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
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
