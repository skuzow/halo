import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import type { ShotReading } from '#layers/mockup/app/utils/readShot';
import { readShot } from '#layers/mockup/app/utils/readShot';
import { paintMockup } from '#layers/mockup/app/utils/paintMockup';

vi.mock(import('#layers/mockup/app/utils/readShot'), () => ({
  readShot: vi.fn()
}));

vi.mock(import('#layers/mockup/app/utils/paintMockup'), () => ({
  paintMockup: vi.fn()
}));

const PALETTE = ['#0a0a0b', '#2a7d94', '#45d1f2', '#13404f'];

const GREY_PALETTE = ['#101010', '#808080', '#a0a0a0', '#f0f0f0'];

const SHOT_SIZE = { width: 1440, height: 900 };

const STAGE_SIZE = { width: 600, height: 315 };

const decodedImage = () => ({ close: vi.fn() }) as unknown as ImageBitmap;

const shotReading = (palette = PALETTE): ShotReading => ({
  kind: 'shot',
  image: decodedImage(),
  ...SHOT_SIZE,
  palette
});

const readsAs = (reading: ShotReading) => {
  vi.mocked(readShot).mockResolvedValue(reading);
};

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountApp = async (route = '/') => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });

  return mounted;
};

const form = (label = 'Create a mockup') =>
  new DOMWrapper(document.querySelector(`main form[aria-label="${label}"]`));

const status = (label?: string) => form(label).find('output');

const image = (type = 'image/png', name = 'landing.png') =>
  new File([new Uint8Array(1024)], name, { type });

const upload = async (file: File, label?: string) => {
  const input = form(label).find<HTMLInputElement>('input[type="file"]');
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [file]
  });
  await input.trigger('change');
  await flushPromises();
};

const transfer = (files: File[]) => ({
  files,
  types: ['Files'],
  getData: () => ''
});

const dispatch = (type: string, file: File) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: transfer([file]) });
  Object.defineProperty(event, 'dataTransfer', { value: transfer([file]) });
  document.body.dispatchEvent(event);
};

const currentPath = () => useRouter().currentRoute.value.path;

const reachPath = (path: string) =>
  vi.waitFor(() => expect(currentPath()).toBe(path));

const openEditor = async (route = '/', file = image()) => {
  await mountApp(route);
  await upload(file, route === '/es' ? 'Crear un mockup' : undefined);
  await reachPath(route === '/' ? '/editor' : `${route}/editor`);
  await flushPromises();
};

const header = () => new DOMWrapper(document.querySelector('header'));

const stage = () =>
  new DOMWrapper(document.querySelector('canvas[role="img"]'));

const lastPainting = () => vi.mocked(paintMockup).mock.lastCall?.[1];

beforeEach(() => {
  readsAs(shotReading());
  vi.spyOn(
    HTMLCanvasElement.prototype,
    'getBoundingClientRect'
  ).mockReturnValue(DOMRect.fromRect(STAGE_SIZE));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  useColorMode().preference = 'system';
  localStorage.clear();
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

describe('editor', () => {
  it('opens an uploaded screenshot in the editor', async () => {
    const file = image('image/webp');

    await openEditor('/', file);

    expect(readShot).toHaveBeenCalledExactlyOnceWith(file);
  });

  it.each(['paste', 'drop'])(
    'opens a screenshot taken by %s in the editor',
    async (type) => {
      await mountApp();
      const file = image('image/jpeg');

      dispatch(type, file);

      await reachPath('/editor');
      expect(readShot).toHaveBeenCalledExactlyOnceWith(file);
    }
  );

  it.each([
    ['a typed web address', 'vuejs.org'],
    ['a Sample', null]
  ])('keeps the editor closed for %s', async (_name, typed) => {
    await mountApp();

    if (typed) {
      await form()
        .find('input[aria-label="Website link or image"]')
        .setValue(typed);
    } else {
      await form()
        .findAll('button[type="button"]:not([aria-label])')[0]!
        .trigger('click');
    }
    await form().trigger('submit');
    await flushPromises();

    expect(currentPath()).toBe('/');
    expect(status().text()).toBe(
      "The editor isn't ready yet. Check back soon."
    );
    expect(readShot).not.toHaveBeenCalled();
  });

  it.each([
    ['/editor', '/'],
    ['/es/editor', '/es']
  ])('sends a visit to %s with no Source back to %s', async (route, home) => {
    await mountApp(route);

    await reachPath(home);
    expect(readShot).not.toHaveBeenCalled();
  });

  it('returns to Create when the screenshot cannot be read', async () => {
    readsAs({ kind: 'unreadable' });

    await mountApp();
    await upload(image());

    await vi.waitFor(() =>
      expect(status().text()).toBe(
        "Couldn't read that image. Try another screenshot."
      )
    );
    expect(currentPath()).toBe('/');
    expect(status().classes()).toContain('text-destructive');
    expect(paintMockup).not.toHaveBeenCalled();
  });

  it('shows the Palette is being read until the Shot is ready', async () => {
    let finishReading: (reading: ShotReading) => void = () => {};
    vi.mocked(readShot).mockReturnValue(
      new Promise((resolve) => {
        finishReading = resolve;
      })
    );

    await openEditor();
    const reading = document.querySelector('main')?.textContent;
    finishReading(shotReading());
    await flushPromises();

    expect(reading).toContain('Reading colours…');
    expect(document.querySelector('main')?.textContent).not.toContain(
      'Reading colours…'
    );
  });

  it('asks the painter for the default Look at the stage size times the pixel ratio', async () => {
    vi.stubGlobal('devicePixelRatio', 2);

    await openEditor();

    expect(lastPainting()).toEqual({
      look: {
        canvas: 'og',
        style: 'glow',
        accent: 2,
        frame: 'dark',
        address: '',
        padding: 12,
        radius: 12,
        shadow: 'medium'
      },
      palette: PALETTE,
      shot: expect.objectContaining(SHOT_SIZE),
      width: 1200,
      height: 630,
      scale: 2
    });
    expect(vi.mocked(paintMockup).mock.lastCall?.[0]).toBe(stage().element);
  });

  it('leads a grey Shot with its second Swatch', async () => {
    readsAs(shotReading(GREY_PALETTE));

    await openEditor();

    expect(lastPainting()?.look.accent).toBe(1);
    expect(lastPainting()?.palette).toEqual(GREY_PALETTE);
  });

  it('announces the stage as an image of a Mockup of the Shot', async () => {
    await openEditor();

    expect(stage().attributes('aria-label')).toBe('Mockup of landing.png');
  });

  it('heads the editor with the way back, the logo, the Shot and the Canvas', async () => {
    await openEditor();

    expect(
      header().find('a[aria-label="Back to Create"]').attributes('href')
    ).toBe('/');
    expect(header().find('a svg').exists()).toBe(true);
    expect(header().text()).toContain('Halo');
    expect(header().find('strong').text()).toBe('landing.png');
    expect(header().text()).toContain('OG image · 1200 × 630');
    expect(document.querySelector('footer')).toBeNull();
  });

  it('switches between the light and dark theme from the header', async () => {
    useColorMode().preference = 'dark';
    await openEditor();

    await header()
      .find('button[aria-label="Switch to light theme"]')
      .trigger('click');
    const afterLight = useColorMode().preference;
    await header()
      .find('button[aria-label="Switch to dark theme"]')
      .trigger('click');

    expect(afterLight).toBe('light');
    expect(useColorMode().preference).toBe('dark');
  });

  it('speaks Spanish on /es', async () => {
    await openEditor('/es');

    expect(
      header().find('a[aria-label="Volver a Crear"]').attributes('href')
    ).toBe('/es');
    expect(header().text()).toContain('Imagen OG · 1200 × 630');
    expect(stage().attributes('aria-label')).toBe('Mockup de landing.png');
  });

  it('explains an unreadable screenshot in Spanish on /es', async () => {
    readsAs({ kind: 'unreadable' });

    await mountApp('/es');
    await upload(image(), 'Crear un mockup');

    await vi.waitFor(() =>
      expect(status('Crear un mockup').text()).toBe(
        'No se pudo leer esa imagen. Prueba con otra captura.'
      )
    );
    expect(currentPath()).toBe('/es');
  });

  it('releases the decoded Shot when the editor closes', async () => {
    const reading = shotReading();
    readsAs(reading);
    await openEditor();

    await useRouter().push('/');
    await reachPath('/');

    expect(reading.kind === 'shot' && reading.image.close).toHaveBeenCalled();
  });

  it('keeps the screenshot out of the URL, cookies and storage', async () => {
    const cookies = document.cookie;

    await openEditor();

    expect(Object.keys(localStorage)).toEqual(
      Object.keys(localStorage).filter((key) => key === 'nuxt-color-mode')
    );
    expect(Object.keys(sessionStorage)).toEqual(
      Object.keys(sessionStorage).filter((key) => key === 'vue-router:scroll')
    );
    expect(document.cookie).toBe(cookies);
    expect(useRouter().currentRoute.value.fullPath).toBe('/editor');
  });
});
