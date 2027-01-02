import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper, flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { imagesDecode } from './testing/imageDecoding';
import { startBusyRetry } from './testing/busyRetry';
import {
  askedCaptures,
  captureAnswers,
  pngAnswer,
  resetCaptures
} from './testing/captureEndpoint';
import {
  colourSchemeOption,
  createForm,
  dispatchTransfer,
  fileTransfer,
  sampleButtons,
  formStatus,
  isFieldInvalid,
  statusTone,
  generateButton,
  imageFile,
  submitAddress,
  uploadFile
} from './testing/createForm';
import { COLD_PAGE_LOAD, currentPath, reachPath } from './testing/navigation';
import { PALETTE, SHOT_SIZE, shotReading } from './testing/shot';
import { slowFile } from './testing/slowFile';
import {
  TOO_MANY_PIXELS,
  headerFile,
  pngHeader
} from '#layers/mockup/app/testing/screenshotHeader';
import type { ShotReading } from '#layers/mockup/app/utils/readShot';
import { readShot } from '#layers/mockup/app/utils/readShot';
import {
  paintMockup,
  paintStyleThumbnail,
  stopPainting
} from '#layers/mockup/app/utils/paintMockup';
import type { Theme } from '#layers/mockup/shared/domain/accentTint';
import { accentTint } from '#layers/mockup/shared/domain/accentTint';

vi.mock(import('#layers/mockup/app/utils/readShot'), () => ({
  readShot: vi.fn()
}));

vi.mock(import('#layers/mockup/app/utils/paintMockup'), () => ({
  paintMockup: vi.fn(),
  paintStyleThumbnail: vi.fn(),
  stopPainting: vi.fn()
}));

const LIGHT_PAGE = ['#1c1c1e', '#8ab8c7', '#dbe9ee', '#ffffff'];

const DARK_PAGE = ['#050506', '#101418', '#1b2a30', '#2a7d94'];

const GREY_PALETTE = ['#101010', '#808080', '#a0a0a0', '#f0f0f0'];

const STAGE_SIZE = { width: 600, height: 315 };

const readsAs = (reading: ShotReading) => {
  vi.mocked(readShot).mockResolvedValue(reading);
};

const readsLater = () => {
  let finish: (reading: ShotReading) => void = () => {};
  vi.mocked(readShot).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );

  return async (reading: ShotReading) => {
    finish(reading);
    await flushPromises();
  };
};

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountApp = async (route = '/') => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });

  return mounted;
};

const openEditor = async (route = '/', file = imageFile()) => {
  await mountApp(route);
  await uploadFile(file, route === '/es' ? 'Crear un mockup' : undefined);
  await reachPath(route === '/' ? '/editor' : `${route}/editor`);
  await flushPromises();
};

const openCapture = async (address: string, route = '/') => {
  await mountApp(route);
  await submitAddress(address, route === '/es' ? 'Crear un mockup' : undefined);
  await reachPath(route === '/' ? '/editor' : `${route}/editor`);
  await flushPromises();
};

const openCaptureIn = async (colourScheme: 'Light' | 'Dark') => {
  await mountApp();
  await colourSchemeOption(colourScheme).trigger('click');
  await submitAddress('vuejs.org');
  await reachPath('/editor');
  await flushPromises();
};

const pressedFrames = () =>
  group('Frame')
    .findAll('button[aria-pressed="true"]')
    .map((button) => button.text());

const announcement = () =>
  document.querySelector('.nuxt-route-announcer [aria-live]')?.textContent;

const header = () => new DOMWrapper(document.querySelector('header'));

const stageImage = () =>
  new DOMWrapper(document.querySelector('svg[role="img"]'));

const stage = () =>
  new DOMWrapper(stageImage().element.parentElement!.querySelector('canvas'));

const inspector = (label = 'Mockup options') =>
  new DOMWrapper(document.querySelector(`aside[aria-label="${label}"]`));

const group = (label: string, inspectorLabel?: string) =>
  inspector(inspectorLabel)
    .findAll('[role="group"], fieldset')
    .find(
      (choices) =>
        (choices.attributes('aria-label') ?? choices.find('legend').text()) ===
        label
    ) ?? inspector(inspectorLabel).find(`[aria-label="${label}"]`);

const choose = async (
  groupLabel: string,
  choice: string,
  inspectorLabel?: string
) => {
  const item = group(groupLabel, inspectorLabel)
    .findAll('button')
    .find((button) => button.text() === choice);
  await item!.trigger('click');
  await flushPromises();
};

const slider = (label: string) =>
  inspector().find(`[role="slider"][aria-label="${label}"]`);

const addressField = (label = 'Address bar') => {
  const id = [...document.querySelectorAll('aside label')]
    .find((element) => element.textContent?.trim() === label)
    ?.getAttribute('for');

  return inspector().find<HTMLInputElement>(`input[id="${id}"]`);
};

const press = async (label: string, key: string) => {
  await slider(label).trigger('keydown', { key });
  await flushPromises();
};

const lastPainting = () => vi.mocked(paintMockup).mock.lastCall?.[1];

const swatches = (groupLabel = 'Palette', inspectorLabel?: string) =>
  group(groupLabel, inspectorLabel).findAll('button');

const pressedSwatches = () =>
  swatches()
    .filter((swatch) => swatch.attributes('aria-pressed') === 'true')
    .map((swatch) => swatch.attributes('aria-label'));

const TINT_VARIABLES = [
  '--primary',
  '--primary-hi',
  '--primary-lo',
  '--primary-foreground',
  '--primary-ink',
  '--primary-soft',
  '--ring'
];

const HALO_TINT = Object.fromEntries(
  TINT_VARIABLES.map((variable) => [variable, ''])
);

const tintingAncestor = (element: Element | null): HTMLElement | null => {
  if (!element) return null;

  if (
    element instanceof HTMLElement &&
    element.style.getPropertyValue('--primary')
  )
    return element;

  return tintingAncestor(element.parentElement);
};

const tintOf = (element: Element) => {
  const style = tintingAncestor(element)?.style;

  return Object.fromEntries(
    TINT_VARIABLES.map((variable) => [
      variable,
      style?.getPropertyValue(variable) ?? ''
    ])
  );
};

const controlsTint = () => tintOf(inspector().element);

const tintVariables = (accent: string, theme: Theme) => {
  const tint = accentTint(accent, theme)!;

  return {
    '--primary': tint.fill,
    '--primary-hi': tint.highlight,
    '--primary-lo': tint.lowlight,
    '--primary-foreground': tint.foreground,
    '--primary-ink': tint.ink,
    '--primary-soft': tint.soft,
    '--ring': tint.ink
  };
};

const headerButton = (label: string) =>
  header().find<HTMLButtonElement>(`button[aria-label="${label}"]`);

const click = async (label: string) => {
  await headerButton(label).trigger('click');
  await flushPromises();
};

const shortcut = async (
  modifier: 'metaKey' | 'ctrlKey',
  { shiftKey = false, target = document.body as Element } = {}
) => {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: shiftKey ? 'Z' : 'z',
      [modifier]: true,
      shiftKey,
      bubbles: true,
      cancelable: true
    })
  );
  await flushPromises();
};

const tooltip = async (label: string) => {
  (headerButton(label).element as HTMLElement).focus();
  await headerButton(label).trigger('focus');
  await flushPromises();

  return [...document.querySelectorAll('[role="tooltip"]')]
    .map((tip) => tip.textContent?.trim())
    .at(-1);
};

const toolbar = (label = 'Screenshot') =>
  new DOMWrapper(
    document.querySelector(`section [role="toolbar"][aria-label="${label}"]`)
  );

const replacePicker = (label?: string) =>
  toolbar(label).find<HTMLInputElement>('input[type="file"]');

const replaceImage = async (file: File, label?: string) => {
  const input = replacePicker(label);
  Object.defineProperty(input.element, 'files', {
    configurable: true,
    value: [file]
  });
  await input.trigger('change');
  await flushPromises();
};

const replaceStatus = () =>
  new DOMWrapper(document.querySelector('section output'));

const exportButton = (label = 'Export') =>
  header()
    .findAll<HTMLButtonElement>('button')
    .find((button) => button.text() === label)!;

const exportPanel = () =>
  new DOMWrapper(document.querySelector('[role="dialog"]'));

const openExport = async (label?: string) => {
  await exportButton(label).trigger('click');
  await flushPromises();
};

const exportChoices = (label: string) =>
  exportPanel().find(`[role="group"][aria-label="${label}"]`);

const pressedExportChoice = (label: string) =>
  exportChoices(label)
    .findAll('button[aria-pressed="true"], button[data-state="on"]')
    .map((button) => button.text());

const chooseExport = async (label: string, choice: string) => {
  await exportChoices(label)
    .findAll('button')
    .find((button) => button.text() === choice)!
    .trigger('click');
  await flushPromises();
};

const OBJECT_URL = 'blob:http://localhost:3000/mockup';

const stubExportEdge = ({ encodes = true } = {}) => {
  const saved: { href: string; download: string }[] = [];
  const toBlob = vi
    .spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementation((callback, type) => {
      callback(encodes ? new Blob(['mockup'], { type }) : null);
    });
  const createObjectURL = vi
    .spyOn(URL, 'createObjectURL')
    .mockReturnValue(OBJECT_URL);
  const revokeObjectURL = vi
    .spyOn(URL, 'revokeObjectURL')
    .mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    saved.push({ href: this.href, download: this.download });
  });

  return { saved, toBlob, createObjectURL, revokeObjectURL };
};

const encodesLater = (edge: ReturnType<typeof stubExportEdge>) => {
  let finishEncoding = () => {};
  edge.toBlob.mockImplementationOnce((callback, type) => {
    finishEncoding = () => callback(new Blob(['mockup'], { type }));
  });

  return async () => {
    finishEncoding();
    await flushPromises();
  };
};

const downloadButton = (label = 'Download PNG') =>
  exportPanel()
    .findAll<HTMLButtonElement>('button')
    .find((button) => button.text() === label)!;

const download = async (label?: string) => {
  await downloadButton(label).trigger('click');
  await flushPromises();
};

const exportStatus = () => exportPanel().find('output');

const stubClipboard = ({
  supportsImages = true,
  refuses = false
}: { supportsImages?: boolean; refuses?: boolean } = {}) => {
  const created: Record<string, Promise<Blob>>[] = [];
  const written: Blob[] = [];

  class FakeClipboardItem {
    constructor(readonly items: Record<string, Promise<Blob>>) {
      if (!supportsImages) throw new TypeError('image/png is not supported');
      created.push(items);
    }
  }

  vi.stubGlobal('ClipboardItem', FakeClipboardItem);
  const write = vi
    .spyOn(navigator.clipboard, 'write')
    .mockImplementation(async (items) => {
      const blobs = await Promise.all(
        items.flatMap((item) =>
          Object.values((item as unknown as FakeClipboardItem).items)
        )
      );
      if (refuses) throw new DOMException('Write refused', 'NotAllowedError');
      written.push(...blobs);
    });

  return { created, written, write };
};

const copyButton = (label = 'Copy image to clipboard') =>
  exportPanel().find<HTMLButtonElement>(`button[aria-label="${label}"]`);

const copy = async (label?: string) => {
  await copyButton(label).trigger('click');
  await flushPromises();
};

const pickSwatch = async (hex: string) => {
  await swatches()
    .find((swatch) => swatch.attributes('aria-label') === hex)!
    .trigger('click');
  await flushPromises();
};

beforeEach(() => {
  readsAs(shotReading());
  imagesDecode();
  vi.mocked(paintMockup).mockResolvedValue(true);
  vi.spyOn(
    HTMLCanvasElement.prototype,
    'getBoundingClientRect'
  ).mockReturnValue(DOMRect.fromRect(STAGE_SIZE));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  resetCaptures();
  useColorMode().preference = 'system';
  localStorage.clear();
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

describe('editor', () => {
  it('opens an uploaded screenshot in the editor', async () => {
    const file = imageFile({ type: 'image/webp' });

    await openEditor('/', file);

    expect(readShot).toHaveBeenCalledExactlyOnceWith(file);
  });

  it.each(['paste', 'drop'])(
    'opens a screenshot taken by %s in the editor',
    async (type) => {
      await mountApp();
      const file = imageFile({ type: 'image/jpeg' });

      dispatchTransfer(document.body, type, fileTransfer([file]));

      await reachPath('/editor');
      expect(readShot).toHaveBeenCalledExactlyOnceWith(file);
    }
  );

  it('opens a Capture as the Shot, named by its address', async () => {
    await openCapture('https://vuejs.org/guide/');

    const [screenshot] = vi.mocked(readShot).mock.lastCall!;
    expect(screenshot.type).toBe('image/png');
    expect(await screenshot.text()).toBe('a screenshot');
    expect(header().find('strong').text()).toBe('vuejs.org/guide');
    expect(toolbar().text()).toContain('vuejs.org/guide');
    expect(stageImage().attributes('aria-label')).toBe(
      'Mockup of vuejs.org/guide'
    );
  });

  it('opens a Capture of a Sample', async () => {
    await mountApp();
    await sampleButtons()[0]!.trigger('click');

    await createForm().trigger('submit');

    await reachPath('/editor');
    expect(askedCaptures()).toEqual([
      expect.objectContaining({ address: 'https://skuz.link/' })
    ]);
    expect(header().find('strong').text()).toBe('skuz.link');
  });

  it('opens a Capture in the Spanish editor from /es', async () => {
    await openCapture('vuejs.org', '/es');

    expect(stageImage().attributes('aria-label')).toBe('Mockup de vuejs.org');
  });

  it.each([
    ['/', undefined, 'Halo - Create a mockup', 'Mockup editor - Halo'],
    [
      '/es',
      'Crear un mockup',
      'Halo - Crear un mockup',
      'Editor de mockups - Halo'
    ]
  ])(
    'titles Create on %s and announces the editor once a Capture opens it',
    async (route, formLabel, createTitle, editorTitle) => {
      await mountApp(route);
      await vi.waitFor(() => expect(document.title).toBe(createTitle));

      await submitAddress('vuejs.org', formLabel);

      await vi.waitFor(() => expect(announcement()).toBe(editorTitle), {
        timeout: COLD_PAGE_LOAD
      });
      expect(document.title).toBe(editorTitle);
    }
  );

  it('starts the address bar of a Capture with its tidied address', async () => {
    await openCapture('https://vuejs.org/guide/');

    expect(addressField().element.value).toBe('vuejs.org/guide');
    expect(lastPainting()?.look.address).toBe('vuejs.org/guide');
  });

  it('shows a Capture of a non-ASCII address readable everywhere and asks for the encoded one', async () => {
    const edge = stubExportEdge();
    await openCapture('españa.es/guía');

    await openExport();
    await download();

    expect(askedCaptures()).toEqual([
      expect.objectContaining({ address: 'https://xn--espaa-rta.es/gu%C3%ADa' })
    ]);
    expect(addressField().element.value).toBe('españa.es/guía');
    expect(header().find('strong').text()).toBe('españa.es/guía');
    expect(toolbar().text()).toContain('españa.es/guía');
    expect(edge.saved.map((file) => file.download)).toEqual([
      'halo-espana-es-3840x2160.png'
    ]);
  });

  it('never undoes past the starting address of a Capture', async () => {
    await openCapture('vuejs.org/guide');
    const undoWhenOpened = headerButton('Undo').element.disabled;

    await addressField().setValue('halo.skuz.dev');
    await flushPromises();
    const changed = lastPainting()?.look.address;
    await click('Undo');
    await shortcut('metaKey');

    expect(undoWhenOpened).toBe(true);
    expect(changed).toBe('halo.skuz.dev');
    expect(addressField().element.value).toBe('vuejs.org/guide');
    expect(lastPainting()?.look.address).toBe('vuejs.org/guide');
    expect(headerButton('Undo').element.disabled).toBe(true);
  });

  it.each([
    ['Light', 'light', 'dark', LIGHT_PAGE],
    ['Dark', 'dark', 'light', DARK_PAGE],
    ['Light', 'light', 'dark', DARK_PAGE],
    ['Dark', 'dark', 'light', LIGHT_PAGE]
  ] as const)(
    'starts a %s Capture in the %s Frame with Halo in %s and a page of %j',
    async (colourScheme, frame, haloTheme, palette) => {
      useColorMode().preference = haloTheme;
      readsAs(shotReading([...palette]));

      await openCaptureIn(colourScheme);

      expect(lastPainting()?.look.frame).toBe(frame);
      expect(pressedFrames()).toEqual([colourScheme]);
    }
  );

  it.each([
    ['Light', 'light'],
    ['Dark', 'dark']
  ] as const)(
    'never undoes past the starting Frame of a %s Capture',
    async (colourScheme, frame) => {
      await openCaptureIn(colourScheme);
      const undoWhenOpened = headerButton('Undo').element.disabled;

      await choose('Frame', 'Plain');
      const changed = lastPainting()?.look.frame;
      await click('Undo');
      await shortcut('metaKey');

      expect(undoWhenOpened).toBe(true);
      expect(changed).toBe('plain');
      expect(lastPainting()?.look.frame).toBe(frame);
      expect(headerButton('Undo').element.disabled).toBe(true);
    }
  );

  it.each(['Light', 'Dark'] as const)(
    'starts an upload in the Dark Frame with %s chosen',
    async (colourScheme) => {
      await mountApp();
      await colourSchemeOption(colourScheme).trigger('click');

      await uploadFile(imageFile());
      await reachPath('/editor');
      await flushPromises();

      expect(lastPainting()?.look.frame).toBe('dark');
    }
  );

  it.each([
    ['Light', 'light'],
    ['Dark', 'dark']
  ] as const)(
    'keeps the starting Frame of a %s Capture when the image is replaced',
    async (colourScheme, frame) => {
      await openCaptureIn(colourScheme);
      const replacement = shotReading(GREY_PALETTE);
      readsAs(replacement);

      await replaceImage(imageFile({ name: 'pricing.png' }));

      expect(lastPainting()).toMatchObject({
        shot: replacement,
        look: { frame }
      });
    }
  );

  it('styles, undoes and exports a Capture like an upload', async () => {
    const edge = stubExportEdge();
    await openCapture('vuejs.org');
    const opened = lastPainting()?.look;

    await pickSwatch('#13404F');
    await choose('Background style', 'Mesh');
    const styled = lastPainting()?.look;
    await click('Undo');
    await openExport();
    await download();

    expect(styled).toEqual({ ...opened, accent: 3, style: 'mesh' });
    expect(lastPainting()).toMatchObject({
      look: { ...opened, accent: 3 },
      shot: { palette: PALETTE }
    });
    expect(edge.saved).toHaveLength(1);
  });

  it('opens a Capture that found Halo busy once', async () => {
    await mountApp();
    await startBusyRetry();

    captureAnswers(pngAnswer);
    vi.advanceTimersByTime(20_000);
    vi.useRealTimers();

    await reachPath('/editor');
    expect(askedCaptures()).toEqual([
      expect.objectContaining({ address: 'https://vuejs.org/' }),
      expect.objectContaining({ address: 'https://vuejs.org/' })
    ]);
    expect(header().find('strong').text()).toBe('vuejs.org');
  });

  it('drops a Capture whose way to the editor was cut short', async () => {
    await mountApp();
    const removeGuard = useRouter().beforeEach((to) => to.path !== '/editor');
    await submitAddress('vuejs.org');
    await vi.waitFor(() =>
      expect(generateButton().attributes('aria-disabled')).toBeUndefined()
    );
    removeGuard();

    await useRouter().push('/editor');
    await flushPromises();

    expect(askedCaptures()).toHaveLength(1);
    expect(currentPath()).toBe('/');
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
    await uploadFile(imageFile());

    await vi.waitFor(() =>
      expect(formStatus().text()).toBe(
        "Couldn't read that image. Try another screenshot."
      )
    );
    expect(currentPath()).toBe('/');
    expect(statusTone()).toBe('error');
    expect(isFieldInvalid()).toBe(false);
    expect(paintMockup).not.toHaveBeenCalled();
  });

  it('ignores an upload that turns out unreadable after the editor closed', async () => {
    const finishReading = readsLater();
    await openEditor();
    await useRouter().push('/');
    await reachPath('/');

    await finishReading({ kind: 'unreadable' });
    mounted?.unmount();
    await mountApp();

    expect(currentPath()).toBe('/');
    expect(formStatus().text()).toBe('');
  });

  it('drops the unreadable refusal when the way back to Create is cut short', async () => {
    const finishReading = readsLater();
    await openEditor();
    const removeGuard = useRouter().beforeEach((to) => to.path !== '/');

    await finishReading({ kind: 'unreadable' });
    removeGuard();
    await useRouter().push('/');
    await reachPath('/');

    expect(formStatus().text()).toBe('');
  });

  it('drops an upload whose way to the editor was cut short', async () => {
    await mountApp();
    const removeGuard = useRouter().beforeEach((to) => to.path !== '/editor');
    await uploadFile(imageFile());
    removeGuard();

    await useRouter().push('/editor');
    await flushPromises();

    expect(currentPath()).toBe('/');
    expect(readShot).not.toHaveBeenCalled();
  });

  it('holds the default Canvas until the Shot is ready', async () => {
    readsLater();

    await openEditor();

    expect(header().text()).toContain('Widescreen · 1920 × 1080');
    expect(stage().element.parentElement?.style.aspectRatio).toBe(
      '1920 / 1080'
    );
  });

  it('shows the Palette is being read until the Shot is ready', async () => {
    const finishReading = readsLater();

    await openEditor();
    const reading = document.querySelector('main')?.textContent;
    await finishReading(shotReading());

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
        canvas: '16:9',
        style: 'glow',
        accent: 2,
        frame: 'dark',
        address: '',
        padding: 12,
        radius: 12,
        shadow: 'medium'
      },
      shot: expect.objectContaining({ ...SHOT_SIZE, palette: PALETTE }),
      width: 1200,
      height: 630
    });
    expect(vi.mocked(paintMockup).mock.lastCall?.[0]).toBe(stage().element);
  });

  it('stops painting the stage once the editor closes', async () => {
    await openEditor();
    const canvas = stage().element;

    await useRouter().push('/');
    await reachPath('/');

    expect(stopPainting).toHaveBeenCalledWith(canvas);
  });

  it('leads a grey Shot with its second Swatch', async () => {
    readsAs(shotReading(GREY_PALETTE));

    await openEditor();

    expect(lastPainting()?.look.accent).toBe(1);
    expect(lastPainting()?.shot.palette).toEqual(GREY_PALETTE);
  });

  it('announces the stage as an image of a Mockup of the Shot', async () => {
    await openEditor();

    expect(stageImage().attributes('aria-label')).toBe('Mockup of landing.png');
  });

  it('heads the editor with the way back, the logo, the Shot and the Canvas', async () => {
    await openEditor();

    expect(
      header().find('a[aria-label="Back to Create"]').attributes('href')
    ).toBe('/');
    expect(header().find('a[aria-label="Halo"]').attributes('href')).toBe('/');
    expect(header().find('strong').text()).toBe('landing.png');
    expect(header().text()).toContain('Widescreen · 1920 × 1080');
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
    expect(header().text()).toContain('Panorámica · 1920 × 1080');
    expect(stageImage().attributes('aria-label')).toBe('Mockup de landing.png');
  });

  it('explains an unreadable screenshot in Spanish on /es', async () => {
    readsAs({ kind: 'unreadable' });

    await mountApp('/es');
    await uploadFile(imageFile(), 'Crear un mockup');

    await vi.waitFor(() =>
      expect(formStatus('Crear un mockup').text()).toBe(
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

  it.each([
    ['an upload', () => openEditor()],
    ['a Capture', () => openCapture('vuejs.org/guide')]
  ])(
    'keeps %s and its Export out of the URL, cookies and storage',
    async (_name, open) => {
      const edge = stubExportEdge();
      const cookies = document.cookie;

      await open();
      await openExport();
      await chooseExport('Scale', '3×');
      await download();

      expect(edge.saved).toHaveLength(1);

      expect(Object.keys(localStorage)).toEqual(
        Object.keys(localStorage).filter((key) => key === 'nuxt-color-mode')
      );
      expect(Object.keys(sessionStorage)).toEqual(
        Object.keys(sessionStorage).filter((key) => key === 'vue-router:scroll')
      );
      expect(document.cookie).toBe(cookies);
      expect(useRouter().currentRoute.value.fullPath).toBe('/editor');
    }
  );

  it.each([
    [
      'OG',
      'og',
      'OG image, 1200 × 630 px.',
      'OG image · 1200 × 630',
      '1200 / 630'
    ],
    [
      '16:9',
      '16:9',
      'Widescreen, 1920 × 1080 px.',
      'Widescreen · 1920 × 1080',
      '1920 / 1080'
    ],
    [
      '1:1',
      '1:1',
      'Square post, 1080 × 1080 px.',
      'Square post · 1080 × 1080',
      '1080 / 1080'
    ],
    [
      '4:5',
      '4:5',
      'Portrait post, 1080 × 1350 px.',
      'Portrait post · 1080 × 1350',
      '1080 / 1350'
    ]
  ])(
    'draws the %s Canvas when it is chosen',
    async (choice, canvas, help, summary, ratio) => {
      await openEditor();
      await choose('Size', choice === '1:1' ? '4:5' : '1:1');

      await choose('Size', choice);

      expect(lastPainting()?.look.canvas).toBe(canvas);
      expect(inspector().text()).toContain(help);
      expect(header().text()).toContain(summary);
      expect(stage().element.parentElement?.style.aspectRatio).toBe(ratio);
    }
  );

  it.each([
    ['Dark', 'dark'],
    ['Light', 'light'],
    ['Plain', 'plain']
  ])('draws the %s Frame when it is chosen', async (choice, frame) => {
    await openEditor();
    await choose('Frame', choice === 'Light' ? 'Plain' : 'Light');

    await choose('Frame', choice);

    expect(lastPainting()?.look.frame).toBe(frame);
    expect(
      group('Frame')
        .findAll('button')
        .map((button) => button.text())
    ).toEqual(['Dark', 'Light', 'Plain']);
  });

  it('draws the address typed in the Address bar field', async () => {
    await openEditor();
    const field = addressField();

    expect(field.element.value).toBe('');
    expect(field.attributes('placeholder')).toBe('yoursite.com');
    expect(lastPainting()?.look.address).toBe('');

    await field.setValue('halo.skuz.dev');
    await flushPromises();

    expect(lastPainting()?.look.address).toBe('halo.skuz.dev');
  });

  it('runs the Corner radius slider from 0 to 24 and announces it in px', async () => {
    await openEditor();

    expect(slider('Corner radius').attributes()).toMatchObject({
      'aria-valuemin': '0',
      'aria-valuemax': '24',
      'aria-valuenow': '12',
      'aria-valuetext': '12px'
    });

    await press('Corner radius', 'ArrowRight');
    expect(lastPainting()?.look.radius).toBe(13);
    expect(slider('Corner radius').attributes('aria-valuetext')).toBe('13px');

    await press('Corner radius', 'End');
    expect(lastPainting()?.look.radius).toBe(24);

    await press('Corner radius', 'Home');
    expect(lastPainting()?.look.radius).toBe(0);
    expect(slider('Corner radius').attributes('aria-valuetext')).toBe('0px');
  });

  it('speaks Spanish in the Frame section on /es', async () => {
    await openEditor('/es');
    const spanish = inspector('Opciones del mockup');

    expect(spanish.text()).toContain('Marco');
    expect(group('Marco', 'Opciones del mockup').text()).toBe(
      'OscuroClaroSimple'
    );
    expect(
      spanish
        .find('[role="slider"][aria-label="Radio de las esquinas"]')
        .attributes('aria-valuetext')
    ).toBe('12 px');

    const label = spanish
      .findAll('label')
      .find((element) => element.text() === 'Barra de direcciones');
    expect(
      spanish
        .find(`input[id="${label?.attributes('for')}"]`)
        .attributes('placeholder')
    ).toBe('tusitio.com');
  });

  it('runs the Padding slider from 0 to 20 and announces it in %', async () => {
    await openEditor();

    expect(slider('Padding').attributes()).toMatchObject({
      'aria-valuemin': '0',
      'aria-valuemax': '20',
      'aria-valuenow': '12',
      'aria-valuetext': '12%'
    });

    await press('Padding', 'ArrowRight');
    expect(lastPainting()?.look.padding).toBe(13);
    expect(slider('Padding').attributes('aria-valuetext')).toBe('13%');

    await press('Padding', 'End');
    expect(lastPainting()?.look.padding).toBe(20);

    await press('Padding', 'Home');
    expect(lastPainting()?.look.padding).toBe(0);
    expect(slider('Padding').attributes('aria-valuetext')).toBe('0%');
  });

  it.each([
    ['None', 'none'],
    ['Soft', 'soft'],
    ['Medium', 'medium']
  ])('draws the %s shadow when it is chosen', async (choice, shadow) => {
    await openEditor();
    await choose('Shadow', choice === 'Soft' ? 'None' : 'Soft');

    await choose('Shadow', choice);

    expect(lastPainting()?.look.shadow).toBe(shadow);
    expect(
      group('Shadow')
        .findAll('button')
        .map((button) => button.text())
    ).toEqual(['None', 'Soft', 'Medium']);
  });

  it.each([
    ['Glow', 'glow'],
    ['Mesh', 'mesh'],
    ['Blur', 'blur'],
    ['Solid', 'solid'],
    ['None', 'none']
  ])('draws the %s Backdrop when it is chosen', async (choice, style) => {
    await openEditor();
    await choose('Background style', choice === 'Mesh' ? 'Solid' : 'Mesh');

    await choose('Background style', choice);

    expect(lastPainting()?.look.style).toBe(style);
    expect(
      group('Background style')
        .findAll('button[aria-pressed="true"]')
        .map((button) => button.text())
    ).toEqual([choice]);
  });

  it('previews each Backdrop Style from the Palette', async () => {
    await openEditor();

    const previews = group('Background style')
      .findAll('button')
      .map((button) => {
        const call = vi
          .mocked(paintStyleThumbnail)
          .mock.calls.findLast(
            ([canvas]) => canvas === button.find('canvas').element
          );

        return [button.text(), call?.[1].look.style, call?.[1].shot.palette];
      });

    expect(previews).toEqual([
      ['Glow', 'glow', PALETTE],
      ['Mesh', 'mesh', PALETTE],
      ['Blur', 'blur', PALETTE],
      ['Solid', 'solid', PALETTE],
      ['None', 'none', PALETTE]
    ]);
  });

  it('labels the inspector, its sections and each group of choices', async () => {
    await openEditor();

    const sections = inspector()
      .findAll('section')
      .filter(
        (section) => section.findAll('[role="group"], [role="slider"]').length
      )
      .map((section) =>
        document
          .getElementById(section.attributes('aria-labelledby')!)
          ?.textContent?.trim()
      );

    expect(sections).toEqual(['Canvas', 'Background', 'Frame', 'Layout']);
    expect(group('Size').exists()).toBe(true);
    expect(group('Frame').exists()).toBe(true);
    expect(slider('Padding').exists()).toBe(true);
    expect(group('Shadow').exists()).toBe(true);
  });

  it('moves between choices with the arrow keys', async () => {
    await openEditor();
    const [og, wide] = group('Size').findAll('button');

    (og!.element as HTMLElement).focus();
    await og!.trigger('keydown', { key: 'ArrowRight' });

    expect(document.activeElement).toBe(wide!.element);
  });

  it('speaks Spanish in the inspector on /es', async () => {
    await openEditor('/es');

    await choose('Tamaño', '1:1', 'Opciones del mockup');

    expect(inspector('Opciones del mockup').text()).toContain(
      'Post cuadrado, 1080 × 1080 px.'
    );
    expect(
      inspector('Opciones del mockup')
        .find('[role="slider"][aria-label="Margen"]')
        .attributes('aria-valuetext')
    ).toBe('12 %');
    expect(
      inspector('Opciones del mockup')
        .find('[role="group"][aria-label="Sombra"]')
        .text()
    ).toBe('NingunaSuaveMedia');
    expect(inspector('Opciones del mockup').text()).toContain('Lienzo');
    expect(inspector('Opciones del mockup').text()).toContain('Diseño');
    expect(
      inspector('Opciones del mockup')
        .find('[role="group"][aria-label="Estilo del fondo"]')
        .text()
    ).toBe('Brillo Malla Difuso Sólido Ninguno');
  });

  it('shows the four Swatches darkest first, named by hex, with the default Accent pressed', async () => {
    await openEditor();

    expect(swatches().map((swatch) => swatch.attributes('aria-label'))).toEqual(
      ['#0A0A0B', '#2A7D94', '#45D1F2', '#13404F']
    );
    expect(pressedSwatches()).toEqual(['#45D1F2']);
  });

  it('leads the Backdrop with the Swatch picked as the Accent', async () => {
    await openEditor();

    await pickSwatch('#13404F');

    expect(lastPainting()?.look.accent).toBe(3);
    expect(pressedSwatches()).toEqual(['#13404F']);
  });

  it('tints the controls with the Accent and retints them when the theme changes', async () => {
    useColorMode().preference = 'dark';
    await openEditor();
    const darkTint = controlsTint();

    await pickSwatch('#2A7D94');
    const pickedTint = controlsTint();
    await header()
      .find('button[aria-label="Switch to light theme"]')
      .trigger('click');
    await flushPromises();

    expect(darkTint).toEqual(tintVariables('#45d1f2', 'dark'));
    expect(pickedTint).toEqual(tintVariables('#2a7d94', 'dark'));
    expect(controlsTint()).toEqual(tintVariables('#2a7d94', 'light'));
  });

  it('tints the Export panel with the Accent', async () => {
    useColorMode().preference = 'dark';
    await openEditor();
    await pickSwatch('#2A7D94');

    await openExport();

    expect(tintOf(exportPanel().element)).toEqual(
      tintVariables('#2a7d94', 'dark')
    );
  });

  it('keeps Halo’s own tint on the controls for a grey Shot', async () => {
    readsAs(shotReading(GREY_PALETTE));

    await openEditor();

    expect(pressedSwatches()).toEqual(['#808080']);
    expect(controlsTint()).toEqual(HALO_TINT);
  });

  it('names the Swatch row in Spanish on /es', async () => {
    await openEditor('/es');

    expect(swatches('Paleta', 'Opciones del mockup')).toHaveLength(4);
  });

  it('undoes and redoes a change to the Look with the header buttons', async () => {
    await openEditor();
    await press('Padding', 'ArrowRight');

    await click('Undo');
    const undone = lastPainting()?.look.padding;
    await click('Redo');

    expect(undone).toBe(12);
    expect(lastPainting()?.look.padding).toBe(13);
  });

  it('disables Undo and Redo when there is nothing to undo or redo', async () => {
    await openEditor();
    const disabled = () => [
      headerButton('Undo').element.disabled,
      headerButton('Redo').element.disabled
    ];
    const opened = disabled();

    await choose('Frame', 'Light');
    const changed = disabled();
    await click('Undo');

    expect(opened).toEqual([true, true]);
    expect(changed).toEqual([false, true]);
    expect(disabled()).toEqual([true, false]);
  });

  it('clears the steps to redo when the Look changes after an undo', async () => {
    await openEditor();
    await choose('Frame', 'Light');
    await click('Undo');

    await choose('Shadow', 'Soft');

    expect(headerButton('Redo').element.disabled).toBe(true);
    expect(lastPainting()?.look).toMatchObject({
      frame: 'dark',
      shadow: 'soft'
    });
  });

  it.each([
    ['⌘Z and ⇧⌘Z', 'metaKey'],
    ['Ctrl Z and Ctrl ⇧ Z', 'ctrlKey']
  ] as const)('undoes and redoes with %s', async (_name, modifier) => {
    await openEditor();
    await choose('Size', '1:1');

    await shortcut(modifier);
    const undone = lastPainting()?.look.canvas;
    await shortcut(modifier, { shiftKey: true });

    expect(undone).toBe('16:9');
    expect(lastPainting()?.look.canvas).toBe('1:1');
  });

  it('leaves ⌘Z and Ctrl Z to the Address bar field while it has focus', async () => {
    await openEditor();
    const field = addressField();
    await field.setValue('halo.skuz.dev');
    await flushPromises();
    field.element.focus();

    await shortcut('metaKey', { target: field.element });
    await shortcut('ctrlKey', { target: field.element });

    expect(lastPainting()?.look.address).toBe('halo.skuz.dev');
    expect(headerButton('Undo').element.disabled).toBe(false);
  });

  it.each([
    ['an Apple platform', 'MacIntel', 'Undo ⌘ Z', 'Redo ⇧ ⌘ Z'],
    ['other platforms', 'Win32', 'Undo Ctrl Z', 'Redo Ctrl ⇧ Z']
  ])(
    'shows the shortcuts of %s in the tooltips',
    async (_name, platform, undoTip, redoTip) => {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
      await openEditor();
      await choose('Frame', 'Light');
      await choose('Shadow', 'Soft');
      await click('Undo');

      expect(await tooltip('Undo')).toBe(undoTip);
      expect(await tooltip('Redo')).toBe(redoTip);
    }
  );

  it.each([
    ['Canvas', () => choose('Size', '4:5'), { canvas: '4:5' }],
    ['Style', () => choose('Background style', 'Solid'), { style: 'solid' }],
    ['Accent', () => pickSwatch('#13404F'), { accent: 3 }],
    ['Frame', () => choose('Frame', 'Plain'), { frame: 'plain' }],
    [
      'address',
      async () => {
        await addressField().setValue('halo.skuz.dev');
        await flushPromises();
      },
      { address: 'halo.skuz.dev' }
    ],
    ['corner radius', () => press('Corner radius', 'End'), { radius: 24 }],
    ['padding', () => press('Padding', 'Home'), { padding: 0 }],
    ['shadow', () => choose('Shadow', 'None'), { shadow: 'none' }]
  ])('undoes and redoes a change to the %s', async (_name, act, changed) => {
    await openEditor();
    const opened = lastPainting()?.look;

    await act();
    await click('Undo');
    const undone = lastPainting()?.look;
    await click('Redo');

    expect(undone).toEqual(opened);
    expect(lastPainting()?.look).toEqual({ ...opened, ...changed });
  });

  it('undoes a burst of slider steps as one step', async () => {
    await openEditor();
    await press('Padding', 'ArrowRight');
    await press('Padding', 'ArrowRight');
    await press('Padding', 'ArrowRight');

    await click('Undo');

    expect(lastPainting()?.look.padding).toBe(12);
    expect(headerButton('Undo').element.disabled).toBe(true);
  });

  it('names Undo and Redo in Spanish on /es', async () => {
    await openEditor('/es');

    expect(headerButton('Deshacer').exists()).toBe(true);
    expect(headerButton('Rehacer').exists()).toBe(true);
  });

  it('names the Shot in a chip on the stage toolbar beside Replace image', async () => {
    await openEditor();

    expect(toolbar().text()).toContain('landing.png');
    expect(toolbar().find('button').text()).toBe('Replace image');
    expect(replacePicker().attributes('accept')).toBe(
      'image/png,image/jpeg,image/webp'
    );
  });

  it('redraws a replaced Shot with the Look kept and its own default Accent', async () => {
    await openEditor();
    await choose('Size', '1:1');
    await choose('Background style', 'Mesh');
    await pickSwatch('#13404F');
    await choose('Frame', 'Light');
    await addressField().setValue('halo.skuz.dev');
    await press('Corner radius', 'End');
    await press('Padding', 'Home');
    await choose('Shadow', 'Soft');
    const replacement = shotReading(GREY_PALETTE);
    readsAs(replacement);

    await replaceImage(imageFile({ type: 'image/webp', name: 'pricing.webp' }));

    expect(lastPainting()).toMatchObject({
      shot: replacement,
      look: {
        canvas: '1:1',
        style: 'mesh',
        accent: 1,
        frame: 'light',
        address: 'halo.skuz.dev',
        padding: 0,
        radius: 24,
        shadow: 'soft'
      }
    });
    expect(toolbar().text()).toContain('pricing.webp');
    expect(header().text()).toContain('pricing.webp');
    expect(stageImage().attributes('aria-label')).toBe(
      'Mockup of pricing.webp'
    );
  });

  it('clears Undo and Redo when the image is replaced', async () => {
    await openEditor();
    await choose('Frame', 'Light');
    await choose('Shadow', 'Soft');
    await click('Undo');

    await replaceImage(imageFile({ type: 'image/jpeg', name: 'pricing.jpg' }));

    expect(headerButton('Undo').element.disabled).toBe(true);
    expect(headerButton('Redo').element.disabled).toBe(true);
  });

  it('closes the replaced Shot', async () => {
    const opened = shotReading();
    readsAs(opened);
    await openEditor();
    readsAs(shotReading());

    await replaceImage(imageFile({ type: 'image/png', name: 'pricing.png' }));

    expect(opened.kind === 'shot' && opened.image.close).toHaveBeenCalled();
  });

  it.each([
    [
      'a wrong type',
      () => imageFile({ type: 'image/gif', name: 'loop.gif' }),
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    ],
    [
      'a file over 10 MB',
      () =>
        new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.png', {
          type: 'image/png'
        }),
      'That image is over 10 MB. Try a smaller screenshot.'
    ],
    [
      'an unreadable file',
      () => {
        readsAs({ kind: 'unreadable' });
        return imageFile({ type: 'image/png', name: 'broken.png' });
      },
      "Couldn't read that image. Try another screenshot."
    ],
    [
      'a screenshot with too many pixels',
      () => headerFile(pngHeader(TOO_MANY_PIXELS)),
      'That image has too many pixels. Try a smaller screenshot.'
    ]
  ])(
    'refuses %s with the message Create gives and keeps the Mockup',
    async (_name, file, message) => {
      await openEditor();
      await choose('Frame', 'Light');
      const kept = lastPainting();
      const paintings = vi.mocked(paintMockup).mock.calls.length;

      await replaceImage(file());

      expect(replaceStatus().text()).toBe(message);
      expect(vi.mocked(paintMockup).mock.calls).toHaveLength(paintings);
      expect(kept?.shot.image.close).not.toHaveBeenCalled();
      expect(toolbar().text()).toContain('landing.png');
      expect(headerButton('Undo').element.disabled).toBe(false);
    }
  );

  it('refuses a replacement with too many pixels without decoding it', async () => {
    await openEditor();
    vi.mocked(readShot).mockClear();

    await replaceImage(headerFile(pngHeader(TOO_MANY_PIXELS)));

    expect(replaceStatus().text()).toBe(
      'That image has too many pixels. Try a smaller screenshot.'
    );
    expect(readShot).not.toHaveBeenCalled();
  });

  it('explains a replacement with too many pixels in Spanish on /es', async () => {
    await openEditor('/es');

    await replaceImage(headerFile(pngHeader(TOO_MANY_PIXELS)), 'Captura');

    expect(replaceStatus().text()).toBe(
      'Esa imagen tiene demasiados píxeles. Prueba con una captura más pequeña.'
    );
  });

  it('opens a replacement of 2880 × 20000', async () => {
    await openEditor();
    const tall = shotReading();
    readsAs(tall);

    await replaceImage(headerFile(pngHeader({ width: 2880, height: 20000 })));

    expect(replaceStatus().text()).toBe('');
    expect(lastPainting()?.shot.image).toBe(tall.kind === 'shot' && tall.image);
  });

  it.each([
    ['a valid one', undefined],
    ['one with too many pixels', TOO_MANY_PIXELS]
  ])(
    'drops an older replacement, %s, before decoding it when a newer one is picked',
    async (_name, size) => {
      await openEditor();
      vi.mocked(readShot).mockClear();
      const older = slowFile(size);
      const newer = imageFile({ name: 'newer.png' });
      await replaceImage(older.file);
      await replaceImage(newer);

      await older.finishReading();

      expect(readShot).toHaveBeenCalledExactlyOnceWith(newer);
      expect(toolbar().text()).toContain('newer.png');
      expect(replaceStatus().text()).toBe('');
    }
  );

  it('drops an older replacement before decoding it when a newer one is refused', async () => {
    await openEditor();
    vi.mocked(readShot).mockClear();
    const older = slowFile();
    await replaceImage(older.file);
    await replaceImage(imageFile({ type: 'image/gif', name: 'loop.gif' }));

    await older.finishReading();

    expect(readShot).not.toHaveBeenCalled();
    expect(replaceStatus().text()).toBe(
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    );
  });

  it('drops a replacement before decoding it when the editor closes', async () => {
    await openEditor();
    vi.mocked(readShot).mockClear();
    const { file, finishReading } = slowFile();
    await replaceImage(file);

    mounted?.unmount();
    mounted = undefined;
    await finishReading();

    expect(readShot).not.toHaveBeenCalled();
  });

  it('clears the refusal once a replace works', async () => {
    await openEditor();
    await replaceImage(imageFile({ type: 'image/gif', name: 'loop.gif' }));

    await replaceImage(imageFile({ type: 'image/png', name: 'pricing.png' }));

    expect(replaceStatus().text()).toBe('');
  });

  it('keeps the newer replace when an older one finishes after it', async () => {
    await openEditor();
    const older = shotReading(GREY_PALETTE);
    const newer = shotReading();
    const finishOlder = readsLater();
    const finishNewer = readsLater();
    await replaceImage(imageFile({ name: 'older.png' }));
    await replaceImage(imageFile({ name: 'newer.png' }));

    await finishNewer(newer);
    await finishOlder(older);

    expect(older.kind === 'shot' && older.image.close).toHaveBeenCalled();
    expect(newer.kind === 'shot' && newer.image.close).not.toHaveBeenCalled();
    expect(lastPainting()?.shot.image).toBe(
      newer.kind === 'shot' && newer.image
    );
    expect(toolbar().text()).toContain('newer.png');
  });

  it('shows no refusal from an older replace that fails after a newer one worked', async () => {
    await openEditor();
    const finishOlder = readsLater();
    const finishNewer = readsLater();
    await replaceImage(imageFile({ name: 'older.png' }));
    await replaceImage(imageFile({ name: 'newer.png' }));

    await finishNewer(shotReading());
    await finishOlder({ kind: 'unreadable' });

    expect(replaceStatus().text()).toBe('');
    expect(toolbar().text()).toContain('newer.png');
  });

  it('puts Export after the theme switch and keeps it disabled until the Shot is ready', async () => {
    const finishReading = readsLater();
    await openEditor();
    const waiting = exportButton().element.disabled;

    await finishReading(shotReading());

    expect(waiting).toBe(true);
    expect(exportButton().element.disabled).toBe(false);
    expect(exportButton().text()).toBe('Export');
    expect(header().findAll('button').at(-1)?.element).toBe(
      exportButton().element
    );
  });

  it('opens Export at 2× with the pixel size of the Canvas', async () => {
    await openEditor();

    await openExport();

    expect(exportPanel().find('h2').text()).toBe('Export');
    expect(pressedExportChoice('Format')).toEqual(['PNG']);
    expect(
      exportChoices('Scale')
        .findAll('button')
        .map((button) => button.text())
    ).toEqual(['1×', '2×', '3×']);
    expect(pressedExportChoice('Scale')).toEqual(['2×']);
    expect(exportStatus().text()).toBe('3840 × 2160 px');
  });

  it('follows the scale and the Canvas in the pixel size', async () => {
    await openEditor();
    await openExport();

    await chooseExport('Scale', '3×');
    const tripled = exportStatus().text();
    await choose('Size', '4:5');

    expect(tripled).toBe('5760 × 3240 px');
    expect(exportStatus().text()).toBe('3240 × 4050 px');
  });

  it('closes Export with Esc and gives focus back to the Export button', async () => {
    await openEditor();
    await openExport();

    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    await flushPromises();

    expect(exportPanel().exists()).toBe(false);
    expect(document.activeElement).toBe(exportButton().element);
  });

  it('closes Export with a click outside it', async () => {
    await openEditor();
    await openExport();

    stage().element.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true })
    );
    await flushPromises();

    expect(exportPanel().exists()).toBe(false);
  });

  it('reaches the Export choices with Tab and moves through them with the arrow keys', async () => {
    await openEditor();
    await openExport();
    const focusedOnOpen = exportPanel().element.contains(
      document.activeElement
    );
    const [one, two] = exportChoices('Scale').findAll('button');

    (one!.element as HTMLElement).focus();
    await one!.trigger('keydown', { key: 'ArrowRight' });

    expect(focusedOnOpen).toBe(true);
    expect(document.activeElement).toBe(two!.element);
  });

  it('downloads the current Look as a PNG at the Canvas size times the scale', async () => {
    const edge = stubExportEdge();
    await openEditor();
    await choose('Frame', 'Light');
    await openExport();
    await chooseExport('Scale', '3×');
    const stagePainting = lastPainting();

    await download();

    const [canvas, painting] = vi.mocked(paintMockup).mock.lastCall!;
    expect(canvas).not.toBe(stage().element);
    expect(painting).toEqual({
      look: stagePainting?.look,
      shot: stagePainting?.shot,
      width: 5760,
      height: 3240
    });
    expect(edge.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png');
    expect(edge.createObjectURL).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'image/png' })
    );
    expect(edge.saved).toEqual([
      { href: OBJECT_URL, download: 'halo-landing-5760x3240.png' }
    ]);
    await vi.waitFor(() =>
      expect(edge.revokeObjectURL).toHaveBeenCalledWith(OBJECT_URL)
    );
    expect(exportPanel().exists()).toBe(true);
    expect(exportStatus().text()).toBe('5760 × 3240 px');
  });

  it.each([
    ['Lumen Example.png', 'halo-lumen-example-3840x2160.png'],
    ['  --Pricing__Page (v2)!!.webp', 'halo-pricing-page-v2-3840x2160.png'],
    ['café.menu.jpg', 'halo-caf-menu-3840x2160.png'],
    ['★★★.png', 'halo-mockup-3840x2160.png']
  ])('names the download of %s as %s', async (fileName, saved) => {
    const edge = stubExportEdge();
    await openEditor('/', imageFile({ name: fileName }));
    await openExport();

    await download();

    expect(edge.saved.map((file) => file.download)).toEqual([saved]);
  });

  it.each([
    ['https://vuejs.org/guide/', 'halo-vuejs-org-3840x2160.png'],
    ['vuejs.org:8080/a.html?x=1.5#top', 'halo-vuejs-org-8080-3840x2160.png']
  ])('names the download of a Capture of %s as %s', async (address, saved) => {
    const edge = stubExportEdge();
    await openCapture(address);
    await openExport();

    await download();

    expect(edge.saved.map((file) => file.download)).toEqual([saved]);
  });

  it('keeps the address bar of a Capture but names the Export after the new file when the image is replaced', async () => {
    const edge = stubExportEdge();
    await openCapture('vuejs.org/guide');

    await replaceImage(
      imageFile({ type: 'image/png', name: 'pricing.v2.png' })
    );
    await openExport();
    await download();

    expect(addressField().element.value).toBe('vuejs.org/guide');
    expect(lastPainting()?.look.address).toBe('vuejs.org/guide');
    expect(edge.saved.map((file) => file.download)).toEqual([
      'halo-pricing-v2-3840x2160.png'
    ]);
  });

  it('says the Mockup is too big when it cannot be encoded, then shows the size again', async () => {
    const edge = stubExportEdge({ encodes: false });
    await openEditor();
    await openExport();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    await download();
    const refused = exportStatus().text();
    vi.advanceTimersByTime(5000);
    await flushPromises();
    vi.useRealTimers();

    expect(refused).toBe(
      'This Mockup is too big for this browser at that scale. Try a smaller one.'
    );
    expect(edge.saved).toEqual([]);
    expect(edge.createObjectURL).not.toHaveBeenCalled();
    expect(exportStatus().text()).toBe('3840 × 2160 px');
  });

  it('clears the last message when a Download then works', async () => {
    const edge = stubExportEdge({ encodes: false });
    await openEditor();
    await openExport();
    await download();
    edge.toBlob.mockImplementation((callback, type) => {
      callback(new Blob(['mockup'], { type }));
    });

    await download();

    expect(edge.saved).toHaveLength(1);
    expect(exportStatus().text()).toBe('3840 × 2160 px');
  });

  it('says the Mockup is too big and enables Download and Copy again when drawing it throws', async () => {
    const edge = stubExportEdge();
    await openEditor();
    await openExport();
    vi.mocked(paintMockup).mockRejectedValueOnce(new Error('painter broke'));

    await download();
    const refused = exportStatus().text();
    const disabled = [
      downloadButton().element.disabled,
      copyButton().element.disabled
    ];
    await download();

    expect(refused).toBe(
      'This Mockup is too big for this browser at that scale. Try a smaller one.'
    );
    expect(disabled).toEqual([false, false]);
    expect(edge.saved).toHaveLength(1);
  });

  it('says the Mockup is too big and encodes nothing when the canvas cannot be drawn at that size', async () => {
    const edge = stubExportEdge();
    const clipboard = stubClipboard();
    await openEditor();
    await openExport();
    vi.mocked(paintMockup).mockResolvedValue(false);

    await download();
    const downloaded = exportStatus().text();
    await copy();

    expect(downloaded).toBe(
      'This Mockup is too big for this browser at that scale. Try a smaller one.'
    );
    expect(exportStatus().text()).toBe(
      'This Mockup is too big for this browser at that scale. Try a smaller one.'
    );
    expect(edge.toBlob).not.toHaveBeenCalled();
    expect(edge.saved).toEqual([]);
    expect(clipboard.written).toEqual([]);
  });

  it('disables Download while an Export is being encoded', async () => {
    const edge = stubExportEdge();
    let finishEncoding = () => {};
    edge.toBlob.mockImplementation((callback, type) => {
      finishEncoding = () => callback(new Blob(['mockup'], { type }));
    });
    await openEditor();
    await openExport();

    await download();
    const busy = downloadButton().element.disabled;
    await download();
    finishEncoding();
    await flushPromises();

    expect(busy).toBe(true);
    expect(edge.toBlob).toHaveBeenCalledOnce();
    expect(edge.saved).toHaveLength(1);
    expect(downloadButton().element.disabled).toBe(false);
  });

  it.each([
    ['JPEG', 'Download JPEG'],
    ['WebP', 'Download WebP'],
    ['PNG', 'Download PNG']
  ])('names the %s format on the Download button', async (format, label) => {
    await openEditor();
    await openExport();
    await chooseExport('Format', format === 'PNG' ? 'JPEG' : 'PNG');

    await chooseExport('Format', format);

    expect(
      exportChoices('Format')
        .findAll('button')
        .map((button) => button.text())
    ).toEqual(['PNG', 'JPEG', 'WebP']);
    expect(pressedExportChoice('Format')).toEqual([format]);
    expect(downloadButton(label).exists()).toBe(true);
  });

  it.each([
    ['JPEG', 'image/jpeg', 'halo-landing-3840x2160.jpg'],
    ['WebP', 'image/webp', 'halo-landing-3840x2160.webp']
  ])(
    'downloads a %s as %s at a quality of 0.92',
    async (format, type, fileName) => {
      const edge = stubExportEdge();
      await openEditor();
      await openExport();
      await chooseExport('Format', format);

      await download(`Download ${format}`);

      expect(edge.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        type,
        0.92
      );
      expect(edge.createObjectURL).toHaveBeenCalledWith(
        expect.objectContaining({ type })
      );
      expect(edge.saved).toEqual([{ href: OBJECT_URL, download: fileName }]);
    }
  );

  it.each([
    ['JPEG', 'None', '#ffffff'],
    ['PNG', 'None', undefined],
    ['WebP', 'None', undefined],
    ['JPEG', 'Glow', undefined]
  ])(
    'gives a %s with the %s Backdrop the background fill %s',
    async (format, style, background) => {
      stubExportEdge();
      await openEditor();
      await choose('Background style', style === 'Glow' ? 'None' : 'Glow');
      await choose('Background style', style);
      await openExport();
      await chooseExport('Format', format);

      await download(`Download ${format}`);

      expect(vi.mocked(paintMockup).mock.lastCall?.[1].background).toBe(
        background
      );
    }
  );

  it('saves nothing and says this browser cannot make WebP when it encodes another type', async () => {
    const edge = stubExportEdge();
    edge.toBlob.mockImplementation((callback) => {
      callback(new Blob(['mockup'], { type: 'image/png' }));
    });
    await openEditor();
    await openExport();
    await chooseExport('Format', 'WebP');

    await download('Download WebP');

    expect(edge.saved).toEqual([]);
    expect(edge.createObjectURL).not.toHaveBeenCalled();
    expect(exportStatus().text()).toBe(
      "This browser can't make WebP. Pick PNG or JPEG."
    );
  });

  it.each([
    ['PNG', 'image/webp'],
    ['JPEG', 'image/png']
  ])(
    'saves nothing and blames no size when a %s is encoded as %s',
    async (format, encodedType) => {
      const edge = stubExportEdge();
      edge.toBlob.mockImplementation((callback) => {
        callback(new Blob(['mockup'], { type: encodedType }));
      });
      await openEditor();
      await openExport();
      await chooseExport('Format', format);

      await download(`Download ${format}`);

      expect(edge.saved).toEqual([]);
      expect(edge.createObjectURL).not.toHaveBeenCalled();
      expect(exportStatus().text()).toBe('3840 × 2160 px');
    }
  );

  it('copies nothing and suggests Download when the copy is encoded as another type', async () => {
    const edge = stubExportEdge();
    edge.toBlob.mockImplementation((callback) => {
      callback(new Blob(['mockup'], { type: 'image/jpeg' }));
    });
    const clipboard = stubClipboard();
    await openEditor();
    await openExport();

    await copy();

    expect(clipboard.written).toEqual([]);
    expect(exportStatus().text()).toBe(
      "This browser can't copy images. Use Download instead."
    );
  });

  it('puts an icon-only Copy button next to Download', async () => {
    await openEditor();
    await openExport();

    const buttons = exportPanel().findAll('button');
    const download = buttons.findIndex(
      (button) => button.element === downloadButton().element
    );

    expect(buttons[download + 1]?.element).toBe(copyButton().element);
    expect(copyButton().text()).toBe('');
    expect(copyButton().find('svg').exists()).toBe(true);
  });

  it('copies the Mockup as a PNG made in the click, says so, then shows the size again', async () => {
    const edge = stubExportEdge();
    const clipboard = stubClipboard();
    await openEditor();
    await openExport();
    await chooseExport('Scale', '3×');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    copyButton().element.click();
    const madeInClick = [
      clipboard.created.length,
      clipboard.write.mock.calls.length
    ];
    await flushPromises();
    const copied = exportStatus().text();
    vi.advanceTimersByTime(5000);
    await flushPromises();
    vi.useRealTimers();

    expect(madeInClick).toEqual([1, 1]);
    expect(Object.keys(clipboard.created[0]!)).toEqual(['image/png']);
    expect(vi.mocked(paintMockup).mock.lastCall?.[1]).toMatchObject({
      width: 5760,
      height: 3240
    });
    expect(clipboard.written.map((blob) => blob.type)).toEqual(['image/png']);
    expect(edge.saved).toEqual([]);
    expect(copied).toBe('Copied the image.');
    expect(exportPanel().exists()).toBe(true);
    expect(exportStatus().text()).toBe('5760 × 3240 px');
  });

  it.each(['JPEG', 'WebP'])(
    'copies a transparent PNG while %s is chosen',
    async (format) => {
      const edge = stubExportEdge();
      const clipboard = stubClipboard();
      await openEditor();
      await choose('Background style', 'None');
      await openExport();
      await chooseExport('Format', format);

      await copy();

      expect(edge.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        'image/png'
      );
      expect(
        vi.mocked(paintMockup).mock.lastCall?.[1].background
      ).toBeUndefined();
      expect(clipboard.written.map((blob) => blob.type)).toEqual(['image/png']);
      expect(exportStatus().text()).toBe('Copied the image.');
    }
  );

  it.each([
    ['has no ClipboardItem', () => vi.stubGlobal('ClipboardItem', undefined)],
    ['cannot copy images', () => stubClipboard({ supportsImages: false })],
    ['refuses the write', () => stubClipboard({ refuses: true })]
  ])('suggests Download when the browser %s', async (_name, stubBrowser) => {
    const edge = stubExportEdge();
    stubBrowser();
    await openEditor();
    await openExport();

    await copy();

    expect(exportStatus().text()).toBe(
      "This browser can't copy images. Use Download instead."
    );
    expect(edge.saved).toEqual([]);
    expect(copyButton().element.disabled).toBe(false);
  });

  it('says the Mockup is too big when the copy cannot be encoded', async () => {
    stubExportEdge({ encodes: false });
    const clipboard = stubClipboard();
    await openEditor();
    await openExport();

    await copy();

    expect(exportStatus().text()).toBe(
      'This Mockup is too big for this browser at that scale. Try a smaller one.'
    );
    expect(clipboard.written).toEqual([]);
  });

  it('disables Download and Copy while either one is in progress', async () => {
    const edge = stubExportEdge();
    const clipboard = stubClipboard();
    const finishCopying = encodesLater(edge);
    await openEditor();
    await openExport();

    await copy();
    const whileCopying = [
      downloadButton().element.disabled,
      copyButton().element.disabled
    ];
    await download();
    await finishCopying();
    const finishDownloading = encodesLater(edge);
    await download();
    const whileDownloading = [
      downloadButton().element.disabled,
      copyButton().element.disabled
    ];
    await copy();
    await finishDownloading();

    expect(whileCopying).toEqual([true, true]);
    expect(whileDownloading).toEqual([true, true]);
    expect(clipboard.written).toHaveLength(1);
    expect(edge.saved).toHaveLength(1);
    expect(edge.toBlob).toHaveBeenCalledTimes(2);
    expect(downloadButton().element.disabled).toBe(false);
    expect(copyButton().element.disabled).toBe(false);
  });

  it('drops a Copy whose Shot is replaced before it finishes', async () => {
    const finishEncoding = encodesLater(stubExportEdge());
    const clipboard = stubClipboard();
    await openEditor();
    await openExport();

    await copy();
    readsAs(shotReading());
    await replaceImage(imageFile({ type: 'image/png', name: 'pricing.png' }));
    await finishEncoding();

    expect(clipboard.written).toEqual([]);
    expect(exportStatus().text()).toBe('3840 × 2160 px');
  });

  it('says nothing about a refused Copy whose Shot is replaced before it finishes drawing', async () => {
    const finishEncoding = encodesLater(stubExportEdge());
    stubClipboard({ supportsImages: false });
    await openEditor();
    await openExport();

    await copy();
    readsAs(shotReading());
    await replaceImage(imageFile({ type: 'image/png', name: 'pricing.png' }));
    await finishEncoding();

    expect(exportStatus().text()).toBe('3840 × 2160 px');
  });

  it('shows the size again when the Shot of a finished Copy is replaced', async () => {
    stubExportEdge();
    stubClipboard();
    await openEditor();
    await openExport();

    await copy();
    const copied = exportStatus().text();
    readsAs(shotReading());
    await replaceImage(imageFile({ type: 'image/png', name: 'pricing.png' }));

    expect(copied).toBe('Copied the image.');
    expect(exportStatus().text()).toBe('3840 × 2160 px');
  });

  it('drops a Copy whose editor closes before it finishes', async () => {
    const finishEncoding = encodesLater(stubExportEdge());
    const clipboard = stubClipboard();
    await openEditor();
    await openExport();

    await copy();
    await useRouter().push('/');
    await reachPath('/');
    await finishEncoding();

    expect(clipboard.written).toEqual([]);
  });

  it('drops an Export whose Shot is replaced before it finishes, and exports the new Shot', async () => {
    const edge = stubExportEdge();
    const finishEncoding = encodesLater(edge);
    await openEditor();
    await openExport();
    await download();
    readsAs(shotReading());
    await replaceImage(imageFile({ type: 'image/png', name: 'pricing.png' }));

    await finishEncoding();
    const droppedSaves = [...edge.saved];
    const droppedStatus = exportStatus().text();
    await download();

    expect(droppedSaves).toEqual([]);
    expect(droppedStatus).toBe('3840 × 2160 px');
    expect(edge.saved).toEqual([
      { href: OBJECT_URL, download: 'halo-pricing-3840x2160.png' }
    ]);
    expect(downloadButton().element.disabled).toBe(false);
  });

  it('drops an Export still drawing when the editor closes', async () => {
    const edge = stubExportEdge();
    const finishEncoding = encodesLater(edge);
    await openEditor();
    await openExport();
    await download();
    mounted?.unmount();
    mounted = undefined;

    await finishEncoding();

    expect(edge.saved).toEqual([]);
    expect(edge.createObjectURL).not.toHaveBeenCalled();
  });

  it('leaves format and scale changes out of undo and redo', async () => {
    await openEditor();
    await openExport();

    await chooseExport('Format', 'JPEG');
    await chooseExport('Scale', '3×');
    await shortcut('metaKey');

    expect(headerButton('Undo').element.disabled).toBe(true);
    expect(pressedExportChoice('Format')).toEqual(['JPEG']);
    expect(pressedExportChoice('Scale')).toEqual(['3×']);
  });

  it('starts every editor visit at PNG, 2×', async () => {
    await openEditor();
    await openExport();
    await chooseExport('Format', 'WebP');
    await chooseExport('Scale', '3×');
    await useRouter().push('/');
    await reachPath('/');

    await uploadFile(imageFile());
    await reachPath('/editor');
    await flushPromises();
    await openExport();

    expect(pressedExportChoice('Format')).toEqual(['PNG']);
    expect(pressedExportChoice('Scale')).toEqual(['2×']);
  });

  it('speaks Spanish in the Export panel on /es', async () => {
    stubExportEdge({ encodes: false });
    await openEditor('/es');

    await openExport('Exportar');
    const labels = [
      exportPanel().find('h2').text(),
      exportChoices('Formato').exists(),
      exportChoices('Escala').exists(),
      downloadButton('Descargar PNG').exists()
    ];
    await download('Descargar PNG');

    expect(labels).toEqual(['Exportar', true, true, true]);
    expect(exportStatus().text()).toBe(
      'Este mockup es demasiado grande para este navegador a esa escala. Prueba con una más pequeña.'
    );
  });

  it('names the format and refuses WebP in Spanish on /es', async () => {
    const edge = stubExportEdge();
    edge.toBlob.mockImplementation((callback) => {
      callback(new Blob(['mockup'], { type: 'image/png' }));
    });
    await openEditor('/es');
    await openExport('Exportar');
    await chooseExport('Formato', 'WebP');

    await download('Descargar WebP');

    expect(exportStatus().text()).toBe(
      'Este navegador no puede crear WebP. Elige PNG o JPEG.'
    );
  });

  it('speaks Spanish when copying on /es', async () => {
    stubExportEdge();
    const clipboard = stubClipboard();
    await openEditor('/es');
    await openExport('Exportar');

    await copy('Copiar imagen al portapapeles');
    const copied = exportStatus().text();
    clipboard.write.mockRejectedValue(new DOMException('', 'NotAllowedError'));
    await copy('Copiar imagen al portapapeles');

    expect(copied).toBe('Imagen copiada.');
    expect(exportStatus().text()).toBe(
      'Este navegador no puede copiar imágenes. Usa Descargar.'
    );
  });

  it('speaks Spanish on the stage toolbar on /es', async () => {
    await openEditor('/es');

    await replaceImage(
      imageFile({ type: 'image/gif', name: 'loop.gif' }),
      'Captura'
    );

    expect(toolbar('Captura').find('button').text()).toBe('Reemplazar imagen');
    expect(replaceStatus().text()).toBe(
      'Ese archivo no es PNG, JPG ni WebP. Prueba con otra captura.'
    );
  });
});
