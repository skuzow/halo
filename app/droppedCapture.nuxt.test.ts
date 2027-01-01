import { mountSuspended } from '@nuxt/test-utils/runtime';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi
} from 'vitest';
import App from './app.vue';
import { startBusyRetry } from './testing/busyRetry';
import {
  askedCaptures,
  busyAnswer,
  captureFinishesLater,
  pngAnswer,
  resetCaptures
} from './testing/captureEndpoint';
import {
  addressInput,
  chosenColourSchemes,
  colourSchemeOption,
  createForm,
  formStatus,
  generateButton,
  imageFile,
  isFieldCapturing,
  isFieldInvalid,
  statusIcon,
  statusTone,
  submitAddress,
  transferFile,
  uploadFile
} from './testing/createForm';
import {
  imagesDecode,
  imagesFailToDecode,
  imagesFailToDecodeLater
} from './testing/imageDecoding';
import { currentPath, holdNavigation, reachPath } from './testing/navigation';
import { passTime } from './testing/passTime';
import { settle } from './testing/settle';
import { shotReading } from './testing/shot';
import { slowFile } from './testing/slowFile';
import {
  TOO_MANY_PIXELS,
  headerFile,
  pngHeader
} from '#layers/mockup/app/testing/screenshotHeader';
import { readShot } from '#layers/mockup/app/utils/readShot';

vi.mock(import('#layers/mockup/app/utils/readShot'), () => ({
  readShot: vi.fn()
}));

vi.mock(import('#layers/mockup/app/utils/paintMockup'), () => ({
  paintMockup: vi.fn(async () => true),
  paintStyleThumbnail: vi.fn(),
  stopPainting: vi.fn()
}));

const CAPTURING = 'Opening that page for a screenshot…';
const SLOW = 'Still opening. Some pages take a little longer…';
const UNREADABLE = "Couldn't read that image. Try another screenshot.";

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountCreatePage = async (
  errorHandler?: (error: unknown) => void,
  route = '/'
) => {
  mounted = await mountSuspended(App, {
    route,
    attachTo: document.body,
    global: { config: { errorHandler } }
  });
};

const askedFor = (count: number) =>
  vi.waitFor(() => expect(askedCaptures()).toHaveLength(count));

const requestSignals = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => url === '/api/capture')
    .map(([, request]) => request?.signal?.aborted);

const startCapture = async (
  late = pngAnswer,
  address = 'vuejs.org',
  formLabel?: string
) => {
  const finish = captureFinishesLater(late);
  const asked = askedCaptures().length;
  await submitAddress(address, formLabel);
  await askedFor(asked + 1);

  return async () => {
    finish();
    await settle();
  };
};

const startCaptureOfTypedAddress = async () => {
  captureFinishesLater(pngAnswer);
  await createForm().trigger('submit');
  await askedFor(1);
};

const passRetryDelay = async () => {
  await passTime(60_000);
};

const editAddress = (typed = 'vuejs.org/guide') =>
  addressInput().setValue(typed);

const pickSample = () =>
  createForm()
    .findAll('button')
    .find((button) => button.text() === 'skuz.link')!
    .trigger('click');

const pickDark = () => colourSchemeOption('Dark').trigger('click');

const switchToDarkTheme = async () => {
  useColorMode().preference = 'dark';
  await settle();
  expect(chosenColourSchemes()).toEqual(['Dark']);
};

const CHANGING_THE_COLOUR_SCHEME = [
  ['picking another Colour scheme', pickDark],
  ['switching the theme', switchToDarkTheme]
] as const;

const typedAddress = () =>
  createForm().find<HTMLInputElement>('input[type="url"]').element.value;

const GIVING_AN_IMAGE = [
  ['uploading', uploadFile],
  ['pasting', transferFile('paste')],
  ['dropping', transferFile('drop')]
] as const;

const expectEditorWith = async (screenshot: Blob) => {
  await reachPath('/editor');
  await settle();
  expect(currentPath()).toBe('/editor');
  expect(vi.mocked(readShot).mock.calls).toEqual([[screenshot]]);
};

const watchNavigations = () => {
  const started = vi.fn();
  onTestFinished(useRouter().beforeEach((to) => started(to.path)));

  return started;
};

const expectIdleForm = () => {
  expect(currentPath()).toBe('/');
  expect(formStatus().text()).toBe('');
  expect(generateButton().attributes('aria-disabled')).toBeUndefined();
  expect(generateButton().find('.animate-spin').exists()).toBe(false);
  expect(isFieldCapturing()).toBe(false);
};

const unopenedAnswer = () =>
  Response.json({ kind: 'unopened' }, { status: 502 });

const LATE_ANSWERS = [
  ['a success', pngAnswer],
  ['a failure', unopenedAnswer],
  ['a busy Halo', busyAnswer]
] as const;

beforeAll(async () => {
  await Promise.all(
    ['/editor', '/privacy'].map((path) => preloadRouteComponents(path))
  );
});

beforeEach(() => {
  useColorMode().preference = 'light';
  vi.spyOn(globalThis, 'fetch');
  imagesDecode();
  vi.mocked(readShot).mockResolvedValue(shotReading());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  resetCaptures();
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
  useColorMode().preference = 'system';
});

describe('editing the address while a Capture runs', () => {
  it.each([
    ['typing', editAddress],
    ['picking a Sample', pickSample]
  ])('drops the Capture on %s', async (_name, edit) => {
    await mountCreatePage();
    await startCapture();

    await edit();

    expect(requestSignals()).toEqual([true]);
    expectIdleForm();
  });

  it.each(LATE_ANSWERS)('ignores %s that comes late', async (_name, late) => {
    await mountCreatePage();
    const finish = await startCapture(late);
    const navigations = watchNavigations();
    await editAddress();

    await finish();

    expectIdleForm();
    expect(navigations).not.toHaveBeenCalled();
  });

  it.each(LATE_ANSWERS)(
    'ignores %s that comes late while a newer Capture runs',
    async (_name, late) => {
      await mountCreatePage();
      const finishOlder = await startCapture(late);
      await startCapture(pngAnswer, 'skuz.link');
      const navigations = watchNavigations();

      await finishOlder();

      expect(navigations).not.toHaveBeenCalled();
      expect(requestSignals()).toEqual([true, false]);
      expect(currentPath()).toBe('/');
      expect(formStatus().text()).toBe(CAPTURING);
      expect(generateButton().attributes('aria-disabled')).toBe('true');
      expect(isFieldCapturing()).toBe(true);
    }
  );

  it('cancels a pending retry', async () => {
    await mountCreatePage();
    await startBusyRetry();

    await editAddress();
    expectIdleForm();
    await passRetryDelay();

    expectIdleForm();
    expect(askedCaptures()).toHaveLength(1);
  });
});

describe('the slow page message of a Capture that is over', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  it('never appears after the Capture is dropped on its first try', async () => {
    await mountCreatePage();
    await startCapture();

    await editAddress();
    await passTime(60_000);

    expectIdleForm();
  });

  it('never appears after the Capture is dropped on its second try', async () => {
    await mountCreatePage();
    await startBusyRetry();
    captureFinishesLater();
    await passTime(20_000);
    expect(formStatus().text()).toBe('Trying that page again…');

    await editAddress();
    await passTime(60_000);

    expectIdleForm();
  });

  it('counts from the start of a newer Capture', async () => {
    await mountCreatePage();
    await startBusyRetry();
    captureFinishesLater();
    await passTime(20_000);
    await passTime(5000);

    await editAddress();
    captureFinishesLater();
    await submitAddress('skuz.link');
    await passTime(7999);
    const underOlderTimer = formStatus().text();
    await passTime(1);

    expect(underOlderTimer).toBe(CAPTURING);
    expect(formStatus().text()).toBe(SLOW);
  });

  it('never replaces the error of a failed Capture', async () => {
    await mountCreatePage();
    const finish = await startCapture(unopenedAnswer);
    await finish();
    const error = formStatus().text();

    await passTime(60_000);

    expect(error).toContain("Couldn't open that page.");
    expect(formStatus().text()).toBe(error);
  });

  it('never replaces the opening of the editor', async () => {
    await mountCreatePage();
    const finish = await startCapture();
    const navigation = holdNavigation();
    await finish();
    await navigation.arrived();

    await passTime(60_000);

    expect(formStatus().text()).toBe('Opening the editor…');
    await navigation.release();
  });
});

describe('changing the Colour scheme while a Capture runs', () => {
  it.each(CHANGING_THE_COLOUR_SCHEME)(
    'drops the Capture and keeps the address on %s',
    async (_name, change) => {
      await mountCreatePage();
      const finish = await startCapture();
      const navigations = watchNavigations();

      await change();
      expectIdleForm();
      await finish();

      expect(requestSignals()).toEqual([true]);
      expectIdleForm();
      expect(typedAddress()).toBe('vuejs.org');
      expect(navigations).not.toHaveBeenCalled();
    }
  );

  it.each(CHANGING_THE_COLOUR_SCHEME)(
    'cancels a pending retry on %s',
    async (_name, change) => {
      await mountCreatePage();
      await startBusyRetry();

      await change();
      expectIdleForm();
      await passRetryDelay();

      expectIdleForm();
      expect(typedAddress()).toBe('vuejs.org');
      expect(askedCaptures()).toHaveLength(1);
    }
  );

  it('keeps the Capture running when the selected one is pressed', async () => {
    await mountCreatePage();
    await startCapture();

    await colourSchemeOption('Light').trigger('click');

    expect(requestSignals()).toEqual([false]);
    expect(formStatus().text()).toBe(CAPTURING);
  });

  it('keeps the Capture running when the theme switches after a pick', async () => {
    await mountCreatePage();
    await pickDark();
    await startCapture();

    for (const theme of ['dark', 'light']) {
      useColorMode().preference = theme;
      await settle();
    }

    expect(requestSignals()).toEqual([false]);
    expect(formStatus().text()).toBe(CAPTURING);
  });
});

describe('giving an image while a Capture runs', () => {
  it.each(GIVING_AN_IMAGE)(
    'drops the Capture on %s a valid one and opens the editor with it',
    async (_name, give) => {
      await mountCreatePage();
      const finish = await startCapture();
      const file = imageFile();

      await give(file);
      await finish();

      expect(requestSignals()).toEqual([true]);
      await expectEditorWith(file);
    }
  );

  it.each(GIVING_AN_IMAGE)(
    'cancels a pending retry on %s a valid one',
    async (_name, give) => {
      await mountCreatePage();
      await startBusyRetry();
      const file = imageFile();

      await give(file);
      await passRetryDelay();

      expect(askedCaptures()).toHaveLength(1);
      await expectEditorWith(file);
    }
  );

  it.each([
    [
      'of the wrong type',
      imageFile({ type: 'image/gif' }),
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    ],
    [
      'that is too large',
      imageFile({ size: 10 * 1024 * 1024 + 1 }),
      'That image is over 10 MB. Try a smaller screenshot.'
    ],
    [
      'with too many pixels',
      headerFile(pngHeader(TOO_MANY_PIXELS)),
      'That image has too many pixels. Try a smaller screenshot.'
    ]
  ])(
    'refuses one %s and keeps the Capture running',
    async (_name, image, message) => {
      await mountCreatePage();
      const finish = await startCapture();

      const pill = statusTone();
      await uploadFile(image);

      await vi.waitFor(() => expect(formStatus().text()).toBe(message));
      expect(pill).toBe('info');
      expect(statusTone()).toBe('error');
      expect(isFieldInvalid()).toBe(false);
      expect(generateButton().attributes('aria-disabled')).toBe('true');
      expect(isFieldCapturing()).toBe(true);
      expect(requestSignals()).toEqual([false]);

      await finish();

      await reachPath('/editor');
    }
  );

  it.each(GIVING_AN_IMAGE)(
    'refuses an unreadable one on %s and keeps the Capture running',
    async (_name, give) => {
      imagesFailToDecode();
      await mountCreatePage();
      const finish = await startCapture();
      const navigations = watchNavigations();

      await give(imageFile());

      await vi.waitFor(() => expect(formStatus().text()).toBe(UNREADABLE));
      expect(statusTone()).toBe('error');
      expect(isFieldInvalid()).toBe(false);
      expect(isFieldCapturing()).toBe(true);
      expect(addressInput().element.value).toBe('vuejs.org');
      expect(requestSignals()).toEqual([false]);
      expect(navigations).not.toHaveBeenCalled();

      await finish();

      await reachPath('/editor');
    }
  );

  it('brings the pill back when Halo turns out busy after an unreadable one', async () => {
    imagesFailToDecode();
    await mountCreatePage();
    const finish = await startCapture(busyAnswer);
    await uploadFile(imageFile());
    await vi.waitFor(() => expect(formStatus().text()).toBe(UNREADABLE));

    await finish();

    await vi.waitFor(() =>
      expect(formStatus().text()).toBe(
        'Halo is busy. Trying again in about 20 seconds…'
      )
    );
    expect(statusTone()).toBe('info');
    expect(isFieldCapturing()).toBe(true);
  });

  it('brings the pill back when the page turns out slow after an unusable one', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mountCreatePage();
    await startCapture();
    await uploadFile(imageFile({ type: 'image/gif' }));
    const underError = statusTone();

    await passTime(8000);

    expect(underError).toBe('error');
    expect(formStatus().text()).toBe(SLOW);
    expect(statusTone()).toBe('info');
  });

  it('brings the pill back when the second try starts after an unusable one', async () => {
    await mountCreatePage();
    await startBusyRetry();
    await uploadFile(imageFile({ type: 'image/gif' }));
    const underError = statusTone();
    captureFinishesLater();

    await passTime(20_000);

    expect(underError).toBe('error');
    expect(formStatus().text()).toBe('Trying that page again…');
    expect(statusTone()).toBe('info');
  });

  it('opens the editor with the Capture that finished before the image turned out unreadable', async () => {
    const decoding = imagesFailToDecodeLater();
    await mountCreatePage();
    const finish = await startCapture();
    const file = imageFile();
    await uploadFile(file);
    await decoding.started();

    await finish();
    expect(currentPath()).toBe('/');
    decoding.fail();

    await reachPath('/editor');
    await settle();
    expect(readShot).toHaveBeenCalledOnce();
    expect(readShot).not.toHaveBeenCalledWith(file);
  });
});

describe('leaving the Create page while a Capture runs', () => {
  it.each(LATE_ANSWERS)('ignores %s that comes late', async (_name, late) => {
    await mountCreatePage();
    const finish = await startCapture(late);
    const navigations = watchNavigations();

    await useRouter().push('/privacy');
    await finish();

    expect(navigations).toHaveBeenCalledExactlyOnceWith('/privacy');
    expect(requestSignals()).toEqual([true]);
    expect(currentPath()).toBe('/privacy');
  });

  it('drops the Capture before the next page has loaded', async () => {
    await mountCreatePage();
    const finish = await startCapture();
    const navigation = holdNavigation();

    void useRouter().push('/privacy');
    await navigation.arrived();
    expectIdleForm();
    await finish();
    await navigation.release();

    expect(requestSignals()).toEqual([true]);
    expect(currentPath()).toBe('/privacy');
  });

  it('cancels a pending retry', async () => {
    await mountCreatePage();
    await startBusyRetry();

    void useRouter().push('/privacy');
    await passRetryDelay();

    await reachPath('/privacy');
    expect(askedCaptures()).toHaveLength(1);
  });

  it('drops the Capture when the page goes away without a navigation', async () => {
    await mountCreatePage();
    const finish = await startCapture();

    mounted?.unmount();
    mounted = undefined;
    await finish();

    expect(requestSignals()).toEqual([true]);
    expect(currentPath()).toBe('/');
  });
});

describe('opening the editor with a finished Capture', () => {
  const recordWhileFormExists = <State>(
    read: () => State,
    formLabel?: string
  ) => {
    const states: State[] = [];
    const observer = new MutationObserver(() => {
      if (createForm(formLabel).exists()) states.push(read());
    });
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true
    });
    onTestFinished(() => observer.disconnect());

    return states;
  };

  it('keeps the field capturing until the editor takes the place of the form', async () => {
    await mountCreatePage();
    const finish = await startCapture();
    const navigation = holdNavigation();
    await finish();
    await navigation.arrived();
    const whileOpening = isFieldCapturing();
    const states = recordWhileFormExists(isFieldCapturing);

    await navigation.release();
    await vi.waitFor(() => expect(createForm().exists()).toBe(false));

    expect(whileOpening).toBe(true);
    expect(states).not.toContain(false);
  });

  it.each([
    ['English', '/', 'Create a mockup', 'Opening the editor…'],
    ['Spanish', '/es', 'Crear un mockup', 'Abriendo el editor…']
  ])(
    'says in %s that the editor is opening until it takes the place of the form',
    async (_name, route, label, message) => {
      await mountCreatePage(undefined, route);
      const finish = await startCapture(pngAnswer, 'vuejs.org', label);
      const navigation = holdNavigation();
      await finish();
      await navigation.arrived();
      const opening = formStatus(label).element.innerHTML;
      const icon = statusIcon(label);
      const said = recordWhileFormExists(() => formStatus(label).text(), label);

      await navigation.release();
      await vi.waitFor(() => expect(createForm(label).exists()).toBe(false));

      expect(opening).toBe(message);
      expect(icon).toContain('lucide-check');
      expect(said.filter((text) => text !== message)).toEqual([]);
    }
  );

  it.each([
    ['is refused', () => false],
    [
      'breaks',
      () => {
        throw new Error('The editor did not load');
      }
    ]
  ])(
    'goes back to an idle form when the way there %s',
    async (_name, block) => {
      await mountCreatePage(vi.fn());
      const finish = await startCapture();
      const arrived = vi.fn();
      onTestFinished(
        useRouter().beforeEach(() => {
          arrived();
          return block();
        })
      );

      await finish();
      await vi.waitFor(() => expect(arrived).toHaveBeenCalledOnce());
      await settle();

      expectIdleForm();
    }
  );
});

describe('opening the editor with a given image', () => {
  it.each(GIVING_AN_IMAGE)(
    'shows no progress on %s one',
    async (_name, give) => {
      await mountCreatePage();
      const navigation = holdNavigation();

      await give(imageFile());
      await navigation.arrived();

      expectIdleForm();
      expect(statusTone()).toBeUndefined();
      await navigation.release();
    }
  );

  it('takes the pill of a dropped Capture away', async () => {
    await mountCreatePage();
    await startCapture();
    const navigation = holdNavigation();

    await uploadFile(imageFile());
    await navigation.arrived();

    expectIdleForm();
    await navigation.release();
  });
});

describe('changing your mind while a finished Capture opens the editor', () => {
  const openSlowly = async () => {
    await mountCreatePage();
    const finish = await startCapture();
    const navigation = holdNavigation();
    await finish();
    await navigation.arrived();

    return navigation;
  };

  it('stays on the Create page when the address is edited', async () => {
    const navigation = await openSlowly();

    await editAddress();
    expectIdleForm();
    await navigation.release();

    expectIdleForm();
  });

  it.each(CHANGING_THE_COLOUR_SCHEME)(
    'stays on the Create page on %s',
    async (_name, change) => {
      const navigation = await openSlowly();

      await change();
      expectIdleForm();
      await navigation.release();

      expectIdleForm();
      expect(typedAddress()).toBe('vuejs.org');
    }
  );

  it('keeps a newer Capture running', async () => {
    const navigation = await openSlowly();

    await startCapture(pngAnswer, 'skuz.link');
    await navigation.release();

    expect(currentPath()).toBe('/');
    expect(formStatus().text()).toBe(CAPTURING);
    expect(generateButton().attributes('aria-disabled')).toBe('true');
    expect(isFieldCapturing()).toBe(true);
  });

  it('opens the editor with an image given instead', async () => {
    const navigation = await openSlowly();
    const file = imageFile();

    await uploadFile(file);
    expect(isFieldCapturing()).toBe(false);
    await navigation.release();

    await expectEditorWith(file);
  });

  it('goes to the page the person chose instead', async () => {
    const navigation = await openSlowly();

    void useRouter().push('/privacy');
    await navigation.arrived(2);
    await navigation.release();

    expect(currentPath()).toBe('/privacy');
    expect(readShot).not.toHaveBeenCalled();
  });
});

describe('changing your mind while Halo reads the size of a screenshot', () => {
  const SLOW_FILES = [
    ['a valid one', undefined],
    ['one with too many pixels', TOO_MANY_PIXELS]
  ] as const;

  it.each(SLOW_FILES)(
    'opens the editor with a newer screenshot and drops %s',
    async (_name, size) => {
      await mountCreatePage();
      const older = slowFile(size);
      const newer = slowFile();
      await uploadFile(older.file);
      await uploadFile(newer.file);

      await older.finishReading();
      expect(currentPath()).toBe('/');
      expect(formStatus().text()).toBe('');
      await newer.finishReading();

      await expectEditorWith(newer.file);
    }
  );

  it.each(SLOW_FILES)(
    'keeps the refusal of a newer file and drops %s',
    async (_name, size) => {
      await mountCreatePage();
      const navigations = watchNavigations();
      const older = slowFile(size);
      await uploadFile(older.file);
      await uploadFile(imageFile({ type: 'image/gif' }));

      await older.finishReading();

      expect(formStatus().text()).toBe(
        "That file isn't a PNG, JPG or WebP. Try another screenshot."
      );
      expect(navigations).not.toHaveBeenCalled();
    }
  );

  it.each(SLOW_FILES)(
    'drops %s when the address is edited',
    async (_name, size) => {
      await mountCreatePage();
      const navigations = watchNavigations();
      const { file, finishReading } = slowFile(size);
      await uploadFile(file);

      await editAddress();
      await finishReading();

      expectIdleForm();
      expect(navigations).not.toHaveBeenCalled();
    }
  );

  it('still opens the editor with the screenshot when the Colour scheme changes', async () => {
    await mountCreatePage();
    const { file, finishReading } = slowFile();
    await uploadFile(file);

    await pickDark();
    await finishReading();

    await expectEditorWith(file);
  });

  it('drops the screenshot when the address is submitted', async () => {
    await mountCreatePage();
    await editAddress();
    const { file, finishReading } = slowFile();
    await uploadFile(file);

    await startCaptureOfTypedAddress();
    await finishReading();

    expect(currentPath()).toBe('/');
    expect(formStatus().text()).toBe(CAPTURING);
    expect(requestSignals()).toEqual([false]);
  });

  it.each(SLOW_FILES)(
    'drops %s when the person leaves the page',
    async (_name, size) => {
      await mountCreatePage();
      const navigations = watchNavigations();
      const { file, finishReading } = slowFile(size);
      await uploadFile(file);

      await useRouter().push('/privacy');
      await finishReading();

      expect(navigations).toHaveBeenCalledExactlyOnceWith('/privacy');
      expect(currentPath()).toBe('/privacy');
    }
  );

  it('drops the screenshot when the page goes away without a navigation', async () => {
    await mountCreatePage();
    const navigations = watchNavigations();
    const { file, finishReading } = slowFile();
    await uploadFile(file);

    mounted?.unmount();
    mounted = undefined;
    await finishReading();

    expect(navigations).not.toHaveBeenCalled();
  });

  it('opens the editor with the screenshot when a Capture finishes meanwhile', async () => {
    await mountCreatePage();
    const finishCapture = await startCapture();
    const { file, finishReading } = slowFile();
    await uploadFile(file);

    await finishCapture();
    await finishReading();

    await expectEditorWith(file);
  });

  it('opens the editor with the Capture that finished meanwhile when the screenshot has too many pixels', async () => {
    await mountCreatePage();
    const finishCapture = await startCapture();
    const { file, finishReading } = slowFile(TOO_MANY_PIXELS);
    await uploadFile(file);

    await finishCapture();
    expect(currentPath()).toBe('/');
    await finishReading();

    await reachPath('/editor');
    await settle();
    expect(readShot).toHaveBeenCalledOnce();
    expect(readShot).not.toHaveBeenCalledWith(file);
  });
});
