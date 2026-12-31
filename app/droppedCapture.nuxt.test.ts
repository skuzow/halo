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
  captureFinishesLater,
  pngAnswer,
  resetCaptures
} from './testing/captureEndpoint';
import {
  addressInput,
  createForm,
  formStatus,
  generateButton,
  imageFile,
  isFieldCapturing,
  isFieldInvalid,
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
import { currentPath, reachPath } from './testing/navigation';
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
const UNREADABLE = "Couldn't read that image. Try another screenshot.";

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountCreatePage = async (errorHandler?: (error: unknown) => void) => {
  mounted = await mountSuspended(App, {
    route: '/',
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

const startCapture = async (late = pngAnswer, address = 'vuejs.org') => {
  const finish = captureFinishesLater(late);
  const asked = askedCaptures().length;
  await submitAddress(address);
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
  vi.advanceTimersByTime(60_000);
  await settle();
};

const editAddress = (typed = 'vuejs.org/guide') =>
  createForm().find('input[type="url"]').setValue(typed);

const pickSample = () =>
  createForm()
    .findAll('button')
    .find((button) => button.text() === 'skuz.link')!
    .trigger('click');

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

const holdNavigation = () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const arrived = vi.fn();
  const stopHolding = useRouter().beforeEach(async () => {
    arrived();
    await held;
  });
  const ended = vi.fn();
  const stopWatching = useRouter().afterEach(() => ended());
  onTestFinished(() => {
    stopHolding();
    stopWatching();
  });

  return {
    arrived: (times = 1) =>
      vi.waitFor(() => expect(arrived).toHaveBeenCalledTimes(times)),
    release: async () => {
      release();
      await vi.waitFor(() =>
        expect(ended).toHaveBeenCalledTimes(arrived.mock.calls.length)
      );
      await settle();
    }
  };
};

const expectIdleForm = () => {
  expect(currentPath()).toBe('/');
  expect(formStatus().text()).toBe('');
  expect(generateButton().attributes('aria-disabled')).toBeUndefined();
  expect(generateButton().find('.animate-spin').exists()).toBe(false);
  expect(isFieldCapturing()).toBe(false);
};

const busyAnswer = () => Response.json({ kind: 'busy' }, { status: 503 });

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
        'Halo is busy. Trying again in a few seconds…'
      )
    );
    expect(statusTone()).toBe('info');
    expect(isFieldCapturing()).toBe(true);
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
  const recordFieldStates = () => {
    const states: boolean[] = [];
    const observer = new MutationObserver(() => {
      if (createForm().exists()) states.push(isFieldCapturing());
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
    const states = recordFieldStates();

    await navigation.release();
    await vi.waitFor(() => expect(createForm().exists()).toBe(false));

    expect(whileOpening).toBe(true);
    expect(states).not.toContain(false);
  });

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
