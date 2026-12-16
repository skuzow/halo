import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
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
import {
  askedCaptures,
  captureFailsAs,
  captureFinishesLater,
  pngAnswer,
  resetCaptures
} from './testing/captureEndpoint';
import {
  createForm,
  dispatchTransfer,
  fileTransfer,
  formStatus,
  generateButton,
  imageFile,
  submitAddress,
  uploadFile
} from './testing/createForm';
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

const RETRYING = 'Halo is busy. Trying again in a few seconds…';

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountCreatePage = async () => {
  mounted = await mountSuspended(App, { route: '/', attachTo: document.body });
};

const currentPath = () => useRouter().currentRoute.value.path;

const askedFor = (count: number) =>
  vi.waitFor(() => expect(askedCaptures()).toHaveLength(count));

const requestSignals = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => url === '/api/capture')
    .map(([, request]) => request?.signal?.aborted);

const settle = async () => {
  await new Promise((resolve) => setImmediate(resolve));
  await flushPromises();
};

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

const startRetry = async () => {
  captureFailsAs('busy', 503);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await submitAddress('vuejs.org');
  await vi.waitFor(() => expect(formStatus().text()).toBe(RETRYING));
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

const transferFile = (type: 'paste' | 'drop') => async (file: File) => {
  dispatchTransfer(document.body, type, fileTransfer([file]));
  await flushPromises();
};

const GIVING_AN_IMAGE = [
  ['uploading', uploadFile],
  ['pasting', transferFile('paste')],
  ['dropping', transferFile('drop')]
] as const;

const reachPath = (path: string) =>
  vi.waitFor(() => expect(currentPath()).toBe(path), { timeout: 4000 });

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
  vi.mocked(readShot).mockResolvedValue({
    kind: 'shot',
    image: { close: vi.fn() } as unknown as ImageBitmap,
    width: 1440,
    height: 900,
    palette: ['#0a0a0b', '#2a7d94', '#45d1f2', '#13404f']
  });
});

afterEach(() => {
  vi.useRealTimers();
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
    }
  );

  it('cancels a pending retry', async () => {
    await mountCreatePage();
    await startRetry();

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
      await startRetry();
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
      { type: 'image/gif' },
      "That file isn't a PNG, JPG or WebP. Try another screenshot."
    ],
    [
      'that is too large',
      { size: 10 * 1024 * 1024 + 1 },
      'That image is over 10 MB. Try a smaller screenshot.'
    ]
  ])(
    'refuses one %s and keeps the Capture running',
    async (_name, image, message) => {
      await mountCreatePage();
      const finish = await startCapture();

      await uploadFile(imageFile(image));

      expect(formStatus().text()).toBe(message);
      expect(generateButton().attributes('aria-disabled')).toBe('true');
      expect(requestSignals()).toEqual([false]);

      await finish();

      await reachPath('/editor');
    }
  );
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
    await startRetry();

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
  });

  it('opens the editor with an image given instead', async () => {
    const navigation = await openSlowly();
    const file = imageFile();

    await uploadFile(file);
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
