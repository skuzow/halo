import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOMWrapper, flushPromises } from '@vue/test-utils';
import { nextTick } from 'vue';
import App from './app.vue';
import { startBusyRetry } from './testing/busyRetry';
import {
  askedCaptures,
  busyAnswer,
  captureAnswers,
  captureFailsAs,
  captureFinishesLater,
  resetCaptures
} from './testing/captureEndpoint';
import {
  addressField,
  addressInput,
  chosenColourSchemes,
  colourSchemeChoice,
  colourSchemeOption,
  createForm,
  dispatchTransfer,
  fileTransfer,
  formStatus,
  generateButton,
  imageFile,
  isFieldCapturing,
  isFieldInvalid,
  statusIcon,
  statusMessage,
  statusTone,
  sampleButtons,
  submitAddress as submit,
  transferFile,
  uploadFile
} from './testing/createForm';
import { imagesDecode, imagesFailToDecode } from './testing/imageDecoding';
import { passTime } from './testing/passTime';
import { settle } from './testing/settle';
import { reachPath } from './testing/navigation';
import {
  detectSystemTheme,
  startInLightSystem,
  switchSystemTheme
} from './testing/systemTheme';
import { injectUtilityStyles } from './testing/utilityStyles';
import {
  TOO_MANY_PIXELS,
  headerFile,
  pngHeader
} from '#layers/mockup/app/testing/screenshotHeader';
import { handOffSource } from '#layers/mockup/app/utils/handOffSource';

vi.mock(
  import('#layers/mockup/app/utils/handOffSource'),
  async (importOriginal) => {
    const original = await importOriginal();

    return { ...original, handOffSource: vi.fn(original.handOffSource) };
  }
);

detectSystemTheme();

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountCreatePage = async (route = '/') => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });

  return mounted;
};

const switchTheme = (name: string) =>
  new DOMWrapper(
    document.querySelector(`footer button[aria-label="${name}"]`)
  ).trigger('click');

const keptInBrowser = () => ({
  address: useRouter().currentRoute.value.fullPath,
  cookies: document.cookie,
  localStorage: { ...localStorage },
  sessionStorage: { ...sessionStorage }
});

const onPlatform = (platform: string) => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
};

const help = () =>
  createForm()
    .findAll('p')
    .find((paragraph) => paragraph.find('kbd').exists())!;

beforeEach(imagesDecode);
beforeEach(startInLightSystem);

afterEach(() => {
  useColorMode().preference = 'system';
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  resetCaptures();
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
});

describe('create form', () => {
  it('offers a labelled field for a link and a Generate button', async () => {
    await mountCreatePage();

    expect(addressInput().attributes('aria-label')).toBe(
      'Website link or image'
    );
    expect(addressInput().attributes('placeholder')).toBe(
      'Paste a link, or drop an image here'
    );
    expect(createForm().find('button[type="submit"]').text()).toBe('Generate');
  });

  it.each([
    ['vuejs.org', 'https://vuejs.org/'],
    ['  skuz.link  ', 'https://skuz.link/'],
    ['http://shadcn-vue.com', 'http://shadcn-vue.com/'],
    ['HTTPS://Vuejs.org/guide?x=1', 'https://vuejs.org/guide?x=1'],
    ['vuejs.org:8080/docs', 'https://vuejs.org:8080/docs'],
    ['vuejs.org:8080', 'https://vuejs.org:8080/'],
    ['vuejs.org:8080?x=1', 'https://vuejs.org:8080/?x=1']
  ])('asks for a Capture of %j as %s', async (typed, href) => {
    captureFinishesLater();
    await mountCreatePage();

    await submit(typed);

    await vi.waitFor(() =>
      expect(askedCaptures()).toEqual([
        { address: href, colourScheme: 'light' }
      ])
    );
  });

  it('shows and announces a running Capture, and ignores more submits', async () => {
    captureFinishesLater();
    await mountCreatePage();
    const idle = generateButton().attributes('aria-disabled');

    await submit('vuejs.org');
    await createForm().trigger('submit');
    await vi.waitFor(() => expect(askedCaptures()).not.toEqual([]));
    await flushPromises();

    expect(idle).toBeUndefined();
    expect(generateButton().attributes('aria-disabled')).toBe('true');
    expect(generateButton().find('.animate-spin').exists()).toBe(true);
    expect(generateButton().text()).toBe('Generate');
    expect(formStatus().text()).toBe('Opening that page for a screenshot…');
    expect(statusTone()).not.toBe('error');
    expect(addressInput().attributes('aria-describedby')).toBeUndefined();
    expect(askedCaptures()).toHaveLength(1);
  });

  it('runs a light around the field only while a Capture runs, silent for screen readers', async () => {
    captureFinishesLater();
    await mountCreatePage();
    const idle = isFieldCapturing();
    const idleLights = addressField().findAll(':scope > svg').length;

    await submit('vuejs.org');

    const lights = addressField().findAll(':scope > svg');
    expect(idle).toBe(false);
    expect(idleLights).toBe(0);
    expect(isFieldCapturing()).toBe(true);
    expect(lights).toHaveLength(1);
    expect(lights[0]!.attributes('aria-hidden')).toBe('true');
  });

  it.each([
    [
      'a page that cannot be opened',
      () => captureFailsAs('unopened', 502),
      "Couldn't open that page. Check the link, or upload a screenshot."
    ],
    [
      'an address the server refuses',
      () => captureFailsAs('invalid', 400),
      "That isn't a web address. Try one like vuejs.org."
    ],
    [
      'too many links in a minute',
      () => captureFailsAs('tooMany', 429),
      "That's a lot of links in a minute. Wait a moment and try again."
    ],
    [
      'an answer Halo does not know',
      () =>
        captureAnswers(() => new Response('<h1>Oops</h1>', { status: 500 })),
      "Couldn't open that page. Check the link, or upload a screenshot."
    ],
    [
      'a network failure',
      () =>
        vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('lost')),
      "Couldn't open that page. Check the link, or upload a screenshot."
    ]
  ])(
    'explains %s, keeps the address and lets the person try again',
    async (_name, fail, message) => {
      await mountCreatePage();
      fail();

      await submit('vuejs.org/guide');

      await vi.waitFor(() => expect(formStatus().text()).toBe(message));
      expect(statusTone()).toBe('error');
      expect(isFieldInvalid()).toBe(true);
      expect(addressInput().attributes('aria-describedby')).toBe(
        formStatus().attributes('id')
      );
      expect(addressInput().element.value).toBe('vuejs.org/guide');
      expect(generateButton().attributes('aria-disabled')).toBeUndefined();
      expect(isFieldCapturing()).toBe(false);
      expect(handOffSource).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['Light', 'light'],
    ['Dark', 'dark']
  ])(
    'says Halo is trying again when it is busy, and asks for the same %s Capture once more after 20 seconds',
    async (option, colourScheme) => {
      await mountCreatePage();
      await colourSchemeOption(option).trigger('click');

      await startBusyRetry('vuejs.org/guide');
      await createForm().trigger('submit');
      vi.advanceTimersByTime(19_000);
      await flushPromises();

      expect(formStatus().attributes('aria-live')).toBe('polite');
      expect(statusTone()).not.toBe('error');
      expect(generateButton().attributes('aria-disabled')).toBe('true');
      expect(generateButton().find('.animate-spin').exists()).toBe(true);
      expect(isFieldCapturing()).toBe(true);
      expect(askedCaptures()).toHaveLength(1);

      captureFinishesLater();
      vi.advanceTimersByTime(1000);

      await vi.waitFor(() =>
        expect(askedCaptures()).toEqual([
          { address: 'https://vuejs.org/guide', colourScheme },
          { address: 'https://vuejs.org/guide', colourScheme }
        ])
      );
      expect(isFieldCapturing()).toBe(true);
    }
  );

  it.each([
    ['busy', 503, 'Halo is busy. Try again later, or upload a screenshot.'],
    [
      'unopened',
      502,
      "Couldn't open that page. Check the link, or upload a screenshot."
    ],
    ['invalid', 400, "That isn't a web address. Try one like vuejs.org."],
    [
      'tooMany',
      429,
      "That's a lot of links in a minute. Wait a moment and try again."
    ]
  ])(
    'takes %s as the final answer of the second try',
    async (kind, status, message) => {
      await mountCreatePage();
      await startBusyRetry('vuejs.org/guide');

      captureFailsAs(kind, status);
      vi.advanceTimersByTime(20_000);
      await vi.waitFor(() => expect(formStatus().text()).toBe(message));
      vi.advanceTimersByTime(60_000);
      await flushPromises();

      expect(formStatus().text()).toBe(message);
      expect(statusTone()).toBe('error');
      expect(isFieldInvalid()).toBe(true);
      expect(addressInput().attributes('aria-describedby')).toBe(
        formStatus().attributes('id')
      );
      expect(addressInput().element.value).toBe('vuejs.org/guide');
      expect(generateButton().attributes('aria-disabled')).toBeUndefined();
      expect(isFieldCapturing()).toBe(false);
      expect(askedCaptures()).toHaveLength(2);
      expect(handOffSource).not.toHaveBeenCalled();
    }
  );

  it.each([
    [
      'English',
      '/',
      'Create a mockup',
      {
        firstTry: 'Opening that page for a screenshot…',
        slow: 'Still opening. Some pages take a little longer…',
        busy: 'Halo is busy. Trying again in about 20 seconds…',
        secondTry: 'Trying that page again…'
      }
    ],
    [
      'Spanish',
      '/es',
      'Crear un mockup',
      {
        firstTry: 'Abriendo esa página para capturarla…',
        slow: 'Seguimos abriéndola. Algunas páginas tardan un poco más…',
        busy: 'Halo está ocupado. Volviendo a intentarlo en unos 20 segundos…',
        secondTry: 'Probando otra vez con esa página…'
      }
    ]
  ])(
    'says in %s what Halo is doing at each phase of both tries',
    async (_name, route, label, says) => {
      await mountCreatePage(route);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const said = () => formStatus(label).element.innerHTML;
      const finishFirstTry = captureFinishesLater(busyAnswer);

      await submit('vuejs.org', label);
      await passTime(7999);
      expect(said()).toBe(says.firstTry);
      expect(statusIcon(label)).toContain('lucide-globe');

      await passTime(1);
      expect(said()).toBe(says.slow);
      expect(statusIcon(label)).toContain('lucide-globe');

      finishFirstTry();
      await settle();
      captureFinishesLater();
      await passTime(19_999);
      expect(said()).toBe(says.busy);
      const ring = statusMessage(label).find('svg[data-slot="busy-ring"]');
      expect(statusIcon(label)).not.toEqual([]);
      expect(statusIcon(label)).not.toContain('lucide-globe');
      expect(ring.attributes('style')).toContain('--ring-length: 20000ms');

      await passTime(1);
      expect(askedCaptures()).toHaveLength(2);
      expect(said()).toBe(says.secondTry);
      expect(statusIcon(label)).toContain('lucide-globe');

      await passTime(7999);
      expect(said()).toBe(says.secondTry);

      await passTime(1);
      expect(said()).toBe(says.slow);
      expect(statusTone(label)).toBe('info');
    }
  );

  it('says in Spanish that Halo is busy on /es', async () => {
    await mountCreatePage('/es');

    await startBusyRetry('vuejs.org', {
      formLabel: 'Crear un mockup',
      message: 'Halo está ocupado. Volviendo a intentarlo en unos 20 segundos…'
    });
    vi.advanceTimersByTime(20_000);
    await vi.waitFor(() =>
      expect(formStatus('Crear un mockup').text()).toBe(
        'Halo está ocupado. Inténtalo más tarde o sube una captura.'
      )
    );
  });

  it.each([
    'vuejs',
    'vue js.org',
    'ftp://vuejs.org',
    'javascript:alert(1)',
    'mailto:hi@vuejs.org',
    'mailto:123@vuejs.org',
    'https://localhost',
    'https://',
    '192.168.1.1',
    '[::1]:3000',
    '2130706433',
    'printer.local',
    'metadata.google.internal.',
    'app.localhost:3000',
    'https://user:pass@vuejs.org'
  ])('rejects %j as not a web address', async (typed) => {
    await mountCreatePage();

    await submit(typed);

    expect(askedCaptures()).toEqual([]);
    expect(formStatus().text()).toBe(
      "That isn't a web address. Try one like vuejs.org."
    );
    expect(statusTone()).toBe('error');
    expect(isFieldInvalid()).toBe(true);
    expect(formStatus().attributes('id')).toBeTruthy();
    expect(addressInput().attributes('aria-describedby')).toBe(
      formStatus().attributes('id')
    );
  });

  it.each(['', '   '])(
    'asks for a Source and refocuses the field on an empty submit of %j',
    async (typed) => {
      await mountCreatePage();
      (
        createForm().find('button[type="submit"]').element as HTMLElement
      ).focus();

      await submit(typed);

      expect(askedCaptures()).toEqual([]);
      expect(formStatus().text()).toBe(
        'Paste a link or add a screenshot first.'
      );
      expect(statusTone()).toBe('error');
      expect(isFieldInvalid()).toBe(true);
      expect(addressInput().attributes('aria-describedby')).toBe(
        formStatus().attributes('id')
      );
      expect(document.activeElement).toBe(addressInput().element);
    }
  );

  it('shows progress as a raised pill and an error as a plain red line, each with its own silent icon', async () => {
    captureFinishesLater();
    await mountCreatePage();
    await submit('vuejs.org');
    const pill = statusMessage();
    const pillClasses = pill.classes();
    const pillIcons = pill.findAll('svg').map((icon) => icon.attributes());

    await submit('vuejs');

    const line = statusMessage();
    const lineIcons = line.findAll('svg').map((icon) => icon.attributes());
    expect(pillClasses).toContain('shadow-raised');
    expect(pillClasses).not.toContain('text-destructive');
    expect(pillIcons).toHaveLength(1);
    expect(pillIcons[0]!.class).toContain('lucide-globe');
    expect(pillIcons[0]!['aria-hidden']).toBe('true');
    expect(line.classes()).toContain('text-destructive');
    expect(line.classes()).not.toContain('shadow-raised');
    expect(lineIcons).toHaveLength(1);
    expect(lineIcons[0]!.class).toContain('lucide-circle-alert');
    expect(lineIcons[0]!['aria-hidden']).toBe('true');
  });

  it('puts a message in the place of the help, which returns when the message clears', async () => {
    await mountCreatePage();
    const idle = help().classes();

    await submit('vuejs');
    const underMessage = help().classes();
    await addressInput().setValue('vuejs.');

    expect(idle).not.toContain('invisible');
    expect(underMessage).toContain('invisible');
    expect(help().classes()).not.toContain('invisible');
    expect(statusMessage().find('svg').exists()).toBe(false);
    expect(statusTone()).toBeUndefined();
  });

  it('announces every message in one polite region that holds only the sentence', async () => {
    await mountCreatePage();
    const region = formStatus();
    const idle = region.element.innerHTML;
    captureFailsAs('unopened', 502);

    await submit('vuejs.org');
    const progress = region.element.innerHTML;
    await vi.waitFor(() => expect(statusTone()).toBe('error'));

    expect(region.attributes('aria-live')).toBe('polite');
    expect(formStatus().element).toBe(region.element);
    expect(idle).toBe('');
    expect(progress).toBe('Opening that page for a screenshot…');
    expect(region.element.innerHTML).toBe(
      "Couldn't open that page. Check the link, or upload a screenshot."
    );
  });

  it('stops marking the field when an unusable image replaces an address error', async () => {
    await mountCreatePage();
    await submit('vuejs');
    const underAddressError = isFieldInvalid();

    await uploadFile(imageFile({ type: 'image/gif' }));

    expect(underAddressError).toBe(true);
    expect(isFieldInvalid()).toBe(false);
  });

  it('clears the message once the field is edited', async () => {
    await mountCreatePage();
    await submit('vuejs');

    await addressInput().setValue('vuejs.');

    expect(formStatus().text()).toBe('');
  });

  it('fills the field with a Sample without submitting', async () => {
    await mountCreatePage();
    await submit('');

    const samples = sampleButtons();
    await samples
      .find((sample) => sample.text() === 'vuejs.org')!
      .trigger('click');

    expect(samples.map((sample) => sample.text())).toEqual([
      'skuz.link',
      'vuejs.org',
      'shadcn-vue.com'
    ]);
    expect(addressInput().element.value).toBe('vuejs.org');
    expect(formStatus().text()).toBe('');
    expect(askedCaptures()).toEqual([]);
  });

  it('speaks Spanish on /es', async () => {
    await mountCreatePage('/es');
    const spanishForm = createForm('Crear un mockup');
    const spanishField = spanishForm.find(
      'input[aria-label="Enlace web o imagen"]'
    );

    await spanishForm.trigger('submit');
    const empty = spanishForm.find('output').text();
    await spanishField.setValue('vuejs');
    await spanishForm.trigger('submit');
    const invalid = spanishForm.find('output').text();
    captureFailsAs('unopened', 502);
    await submit('vuejs.org', 'Crear un mockup');
    const capturing = spanishForm.find('output').text();

    expect(spanishField.attributes('placeholder')).toBe(
      'Pega un enlace o suelta una imagen aquí'
    );
    expect(spanishForm.find('button[type="submit"]').text()).toBe('Generar');
    expect(spanishForm.text()).toContain('Prueba');
    expect(empty).toBe(
      'Primero pega un enlace o añade una captura de pantalla.'
    );
    expect(invalid).toBe(
      'Eso no es una dirección web. Prueba con una como vuejs.org.'
    );
    expect(capturing).toBe('Abriendo esa página para capturarla…');
    await vi.waitFor(() =>
      expect(spanishForm.find('output').text()).toBe(
        'No se pudo abrir esa página. Revisa el enlace o sube una captura.'
      )
    );
  });

  it('does not try again by itself after too many links in a minute', async () => {
    await mountCreatePage();
    captureFailsAs('tooMany', 429);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    try {
      await submit('vuejs.org');
      await vi.waitFor(() =>
        expect(formStatus().text()).toContain('a lot of links')
      );
      await vi.advanceTimersByTimeAsync(60_000);
      await flushPromises();
    } finally {
      vi.useRealTimers();
    }

    expect(askedCaptures()).toHaveLength(1);
    expect(formStatus().text()).toBe(
      "That's a lot of links in a minute. Wait a moment and try again."
    );
  });

  it('explains too many links in a minute in Spanish on /es', async () => {
    await mountCreatePage('/es');
    captureFailsAs('tooMany', 429);

    await submit('vuejs.org', 'Crear un mockup');

    await vi.waitFor(() =>
      expect(formStatus('Crear un mockup').text()).toBe(
        'Son muchos enlaces en un minuto. Espera un momento y vuelve a intentarlo.'
      )
    );
  });

  it('opens a picker for PNG, JPEG and WebP from the Upload image button', async () => {
    await mountCreatePage();
    const picker = createForm().find<HTMLInputElement>('input[type="file"]');
    const click = vi.spyOn(picker.element, 'click');

    await createForm()
      .find('button[aria-label="Upload image"]')
      .trigger('click');

    expect(click).toHaveBeenCalledOnce();
    expect(picker.attributes('accept')).toBe('image/png,image/jpeg,image/webp');
  });

  it('hands an uploaded screenshot off to the editor', async () => {
    await mountCreatePage();
    const file = imageFile({ type: 'image/webp' });

    await uploadFile(file);

    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file
    });
    expect(formStatus().text()).toBe('');
    expect(statusTone()).not.toBe('error');
  });

  it.each([
    ['image/gif', 1024],
    ['image/svg+xml', 1024],
    ['application/pdf', 1024],
    ['', 1024],
    ['image/gif', 11 * 1024 * 1024]
  ])('refuses a %s file as the wrong type', async (type, size) => {
    await mountCreatePage();

    await uploadFile(imageFile({ type, size }));

    expect(handOffSource).not.toHaveBeenCalled();
    expect(formStatus().text()).toBe(
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    );
    expect(statusTone()).toBe('error');
    expect(isFieldInvalid()).toBe(false);
    expect(addressInput().attributes('aria-describedby')).toBeUndefined();
  });

  it.each(['image/png', 'image/jpeg', 'image/webp'])(
    'refuses a %s over 10 MB as too large',
    async (type) => {
      await mountCreatePage();

      await uploadFile(imageFile({ type, size: 10 * 1024 * 1024 + 1 }));

      expect(handOffSource).not.toHaveBeenCalled();
      expect(formStatus().text()).toBe(
        'That image is over 10 MB. Try a smaller screenshot.'
      );
      expect(statusTone()).toBe('error');
      expect(isFieldInvalid()).toBe(false);
      expect(addressInput().attributes('aria-describedby')).toBeUndefined();
    }
  );

  it.each([
    ['picked', uploadFile],
    ['dropped', transferFile('drop')],
    ['pasted', transferFile('paste')]
  ])(
    'refuses a %s screenshot with too many pixels without decoding it',
    async (_name, give) => {
      const decode = vi.fn();
      vi.stubGlobal('createImageBitmap', decode);
      await mountCreatePage();

      await give(headerFile(pngHeader(TOO_MANY_PIXELS)));

      await vi.waitFor(() =>
        expect(formStatus().text()).toBe(
          'That image has too many pixels. Try a smaller screenshot.'
        )
      );
      expect(statusTone()).toBe('error');
      expect(isFieldInvalid()).toBe(false);
      expect(addressInput().attributes('aria-describedby')).toBeUndefined();
      expect(handOffSource).not.toHaveBeenCalled();
      expect(decode).not.toHaveBeenCalled();
    }
  );

  it('refuses an unreadable screenshot without leaving the page or marking the field', async () => {
    imagesFailToDecode();
    await mountCreatePage();

    await uploadFile(imageFile());

    await vi.waitFor(() =>
      expect(formStatus().text()).toBe(
        "Couldn't read that image. Try another screenshot."
      )
    );
    expect(statusTone()).toBe('error');
    expect(isFieldInvalid()).toBe(false);
    expect(addressInput().attributes('aria-describedby')).toBeUndefined();
    expect(handOffSource).not.toHaveBeenCalled();
  });

  it('explains a screenshot with too many pixels in Spanish on /es', async () => {
    await mountCreatePage('/es');

    await uploadFile(headerFile(pngHeader(TOO_MANY_PIXELS)), 'Crear un mockup');

    await vi.waitFor(() =>
      expect(formStatus('Crear un mockup').text()).toBe(
        'Esa imagen tiene demasiados píxeles. Prueba con una captura más pequeña.'
      )
    );
  });

  it.each([
    [5120, 2880],
    [1440, 20000],
    [2880, 20000]
  ])('takes a screenshot of %i × %i', async (width, height) => {
    await mountCreatePage();
    const file = headerFile(pngHeader({ width, height }));

    await uploadFile(file);

    await vi.waitFor(() =>
      expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
        kind: 'upload',
        file
      })
    );
    expect(formStatus().text()).toBe('');
  });

  it('takes a screenshot of exactly 10 MB', async () => {
    await mountCreatePage();
    const file = imageFile({ type: 'image/jpeg', size: 10 * 1024 * 1024 });

    await uploadFile(file);

    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file
    });
  });

  it('takes an image pasted anywhere on the page as an upload', async () => {
    await mountCreatePage();
    const file = imageFile({ type: 'image/png' });

    const paste = dispatchTransfer(
      document.body,
      'paste',
      fileTransfer([file])
    );
    await flushPromises();

    expect(paste.defaultPrevented).toBe(true);
    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file
    });
    expect(formStatus().text()).toBe('');
  });

  it('lets pasted text through to the field', async () => {
    await mountCreatePage();

    const paste = dispatchTransfer(
      addressInput().element,
      'paste',
      fileTransfer([], 'vuejs.org')
    );
    await nextTick();

    expect(paste.defaultPrevented).toBe(false);
    expect(handOffSource).not.toHaveBeenCalled();
    expect(formStatus().text()).toBe('');
  });

  it('lets a pasted file that is not an image through', async () => {
    await mountCreatePage();

    const paste = dispatchTransfer(
      document.body,
      'paste',
      fileTransfer([imageFile({ type: 'application/pdf' })])
    );
    await nextTick();

    expect(paste.defaultPrevented).toBe(false);
    expect(handOffSource).not.toHaveBeenCalled();
    expect(formStatus().text()).toBe('');
  });

  it('explains a pasted image that is not a PNG, JPG or WebP', async () => {
    await mountCreatePage();

    dispatchTransfer(
      document.body,
      'paste',
      fileTransfer([imageFile({ type: 'image/gif' })])
    );
    await nextTick();

    expect(handOffSource).not.toHaveBeenCalled();
    expect(formStatus().text()).toBe(
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    );
  });

  it('shows the drag-over state while files are dragged over the page', async () => {
    await mountCreatePage();

    dispatchTransfer(document.body, 'dragenter', fileTransfer([imageFile()]));
    const over = dispatchTransfer(
      document.body,
      'dragover',
      fileTransfer([imageFile()])
    );
    await nextTick();
    const dragging = addressField().attributes('data-drag');
    dispatchTransfer(document.body, 'dragleave', fileTransfer([imageFile()]));
    await nextTick();

    expect(over.defaultPrevented).toBe(true);
    expect(dragging).toBe('true');
    expect(addressField().attributes('data-drag')).toBeUndefined();
  });

  it('ignores a drag that carries no files', async () => {
    await mountCreatePage();

    dispatchTransfer(document.body, 'dragenter', fileTransfer([], 'vuejs.org'));
    const over = dispatchTransfer(
      document.body,
      'dragover',
      fileTransfer([], 'vuejs.org')
    );
    await nextTick();

    expect(over.defaultPrevented).toBe(false);
    expect(addressField().attributes('data-drag')).toBeUndefined();
  });

  it('takes the first file dropped anywhere on the page', async () => {
    await mountCreatePage();
    const first = imageFile({ type: 'image/jpeg' });

    dispatchTransfer(document.body, 'dragenter', fileTransfer([first]));
    dispatchTransfer(document.body, 'dragover', fileTransfer([first]));
    const drop = dispatchTransfer(
      document.body,
      'drop',
      fileTransfer([first, imageFile({ type: 'image/gif' })])
    );
    await flushPromises();

    expect(drop.defaultPrevented).toBe(true);
    expect(handOffSource).toHaveBeenCalledExactlyOnceWith({
      kind: 'upload',
      file: first
    });
    expect(addressField().attributes('data-drag')).toBeUndefined();
    expect(formStatus().text()).toBe('');
  });

  it('stops listening for pastes and drops once the page is gone', async () => {
    await mountCreatePage();
    mounted?.unmount();
    mounted = undefined;

    const paste = dispatchTransfer(
      document.body,
      'paste',
      fileTransfer([imageFile()])
    );
    const over = dispatchTransfer(
      document.body,
      'dragover',
      fileTransfer([imageFile()])
    );
    const drop = dispatchTransfer(
      document.body,
      'drop',
      fileTransfer([imageFile()])
    );

    expect(paste.defaultPrevented).toBe(false);
    expect(over.defaultPrevented).toBe(false);
    expect(drop.defaultPrevented).toBe(false);
    expect(handOffSource).not.toHaveBeenCalled();
  });

  it.each([
    ['MacIntel', '⌘ V'],
    ['iPhone', '⌘ V'],
    ['Win32', 'Ctrl V'],
    ['Linux x86_64', 'Ctrl V']
  ])('shows the paste shortcut on %s as %s', async (platform, shortcut) => {
    onPlatform(platform);
    await mountCreatePage();

    expect(help().find('kbd').text()).toBe(shortcut);
    expect(help().text()).toBe(
      `Works with any public URL or a PNG, JPG or WebP. You can also paste an image with ${shortcut} or drop it anywhere on the page. Sites that don't follow the system setting look the same in light and dark.`
    );
  });

  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', '⌘ V'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Ctrl V']
  ])(
    'reads the paste shortcut from the user agent %s when the platform is blank',
    async (userAgent, shortcut) => {
      onPlatform('');
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      await mountCreatePage();

      expect(help().find('kbd').text()).toBe(shortcut);
    }
  );

  it('explains screenshots in Spanish on /es', async () => {
    onPlatform('Win32');
    await mountCreatePage('/es');
    const spanishForm = createForm('Crear un mockup');
    const picker = spanishForm.find<HTMLInputElement>('input[type="file"]');
    const pickFile = async (file: File) => {
      Object.defineProperty(picker.element, 'files', {
        configurable: true,
        value: [file]
      });
      await picker.trigger('change');

      return spanishForm.find('output').text();
    };

    const wrongType = await pickFile(imageFile({ type: 'image/gif' }));
    const tooLarge = await pickFile(
      imageFile({ type: 'image/png', size: 11 * 1024 * 1024 })
    );

    expect(spanishForm.find('button[aria-label="Subir imagen"]').text()).toBe(
      'Subir imagen'
    );
    expect(
      spanishForm
        .findAll('p')
        .find((paragraph) => paragraph.find('kbd').exists())!
        .text()
    ).toBe(
      'Funciona con cualquier URL pública o un PNG, JPG o WebP. También puedes pegar una imagen con Ctrl V o soltarla en cualquier parte de la página. Los sitios que no siguen el ajuste del sistema se ven igual en claro y en oscuro.'
    );
    expect(wrongType).toBe(
      'Ese archivo no es PNG, JPG ni WebP. Prueba con otra captura.'
    );
    expect(tooLarge).toBe(
      'Esa imagen pasa de 10 MB. Prueba con una captura más pequeña.'
    );
  });
});

describe('Colour scheme of a Capture', () => {
  it('sits under the status message and above the Samples', async () => {
    await mountCreatePage();
    const rows = [
      addressField().element,
      statusMessage().element,
      colourSchemeChoice().element,
      sampleButtons()[0]!.element
    ];

    const inPageOrder = rows.toSorted((one, other) =>
      one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1
    );

    expect(inPageOrder).toEqual(rows);
  });

  it.each([
    ['light', 'dark', 'Light'],
    ['dark', 'light', 'Dark']
  ] as const)(
    'starts from the %s theme Halo is showing on a %s system',
    async (theme, system, option) => {
      switchSystemTheme(system);
      useColorMode().preference = theme;

      await mountCreatePage();

      expect(chosenColourSchemes()).toEqual([option]);
    }
  );

  it.each([
    ['light', 'Light'],
    ['dark', 'Dark']
  ] as const)(
    'starts from the theme a %s system resolves to',
    async (system, option) => {
      switchSystemTheme(system);

      await mountCreatePage();

      expect(useColorMode().preference).toBe('system');
      expect(chosenColourSchemes()).toEqual([option]);
    }
  );

  it('follows theme switches until the person picks one', async () => {
    await mountCreatePage();

    await switchTheme('Dark theme');
    const afterDark = chosenColourSchemes();
    await switchTheme('Light theme');
    const afterLight = chosenColourSchemes();
    await colourSchemeOption('Dark').trigger('click');
    await colourSchemeOption('Dark').trigger('click');
    await switchTheme('Dark theme');
    await switchTheme('Light theme');

    expect(afterDark).toEqual(['Dark']);
    expect(afterLight).toEqual(['Light']);
    expect(chosenColourSchemes()).toEqual(['Dark']);
  });

  it('follows a system that switches theme', async () => {
    await mountCreatePage();
    expect(chosenColourSchemes()).toEqual(['Light']);

    switchSystemTheme('dark');

    await vi.waitFor(() => expect(chosenColourSchemes()).toEqual(['Dark']));
  });

  it('changes nothing when the selected option is pressed, so it still follows the theme', async () => {
    await mountCreatePage();

    await colourSchemeOption('Light').trigger('click');
    const afterPress = chosenColourSchemes();
    await switchTheme('Dark theme');

    expect(afterPress).toEqual(['Light']);
    expect(chosenColourSchemes()).toEqual(['Dark']);
  });

  it('starts from the theme again after leaving the page, and keeps the pick nowhere', async () => {
    await mountCreatePage();
    const kept = keptInBrowser();

    await colourSchemeOption('Dark').trigger('click');
    const keptAfterPick = keptInBrowser();
    await useRouter().push('/privacy');
    await reachPath('/privacy');
    await useRouter().push('/');
    await reachPath('/');

    await vi.waitFor(() => expect(chosenColourSchemes()).toEqual(['Light']));
    expect(keptAfterPick).toEqual(kept);
  });

  it.each([
    ['a typed address', () => submit('vuejs.org')],
    [
      'a Sample',
      async () => {
        await sampleButtons()
          .find((sample) => sample.text() === 'vuejs.org')!
          .trigger('click');
        await createForm().trigger('submit');
      }
    ]
  ])('sends the pick with the Capture of %s', async (_name, generate) => {
    await mountCreatePage();
    await colourSchemeOption('Dark').trigger('click');

    await generate();

    await vi.waitFor(() =>
      expect(askedCaptures()).toEqual([
        { address: 'https://vuejs.org/', colourScheme: 'dark' }
      ])
    );
  });

  it('moves between the options with the arrow keys, without submitting', async () => {
    await mountCreatePage();
    const light = colourSchemeOption('Light');
    const dark = colourSchemeOption('Dark');

    (light.element as HTMLElement).focus();
    await light.trigger('keydown', { key: 'ArrowRight' });

    expect(document.activeElement).toBe(dark.element);
    expect(dark.attributes('type')).toBe('button');
  });

  it('clears the message on a change, and keeps it when the selected option is pressed', async () => {
    await mountCreatePage();
    await submit('vuejs');

    await colourSchemeOption('Light').trigger('click');
    const afterSelected = formStatus().text();
    await colourSchemeOption('Dark').trigger('click');

    expect(afterSelected).toBe(
      "That isn't a web address. Try one like vuejs.org."
    );
    expect(formStatus().text()).toBe('');
    expect(addressInput().element.value).toBe('vuejs');
  });

  it('is named in Spanish on /es', async () => {
    await mountCreatePage('/es');

    expect(
      colourSchemeChoice('Esquema de color')
        .findAll('button')
        .map((option) => option.text())
    ).toEqual(['Claro', 'Oscuro']);
  });
});

describe('keyboard focus on the Create page', () => {
  it('rings every option, button and link', async () => {
    await mountCreatePage();
    const removeUtilityStyles = await injectUtilityStyles();
    const controls = [
      ...document.querySelectorAll<HTMLElement>('button, a[href]')
    ];

    const rings = controls.map((control) => {
      control.focus();
      const { outlineStyle, outlineWidth, outlineOffset } =
        getComputedStyle(control);

      return [
        control.getAttribute('aria-label') ?? control.textContent.trim(),
        `${outlineWidth} ${outlineStyle}, ${outlineOffset} away`
      ];
    });
    removeUtilityStyles();

    expect(rings.map(([name]) => name)).toEqual(
      expect.arrayContaining(['Light', 'Dark', 'Upload image', 'Generate'])
    );
    expect(rings).toEqual(rings.map(([name]) => [name, '2px solid, 2px away']));
  });
});
