import { mountSuspended } from '@nuxt/test-utils/runtime';
import { DOMWrapper } from '@vue/test-utils';
import type { GradientConfig } from 'hazeglow/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './app.vue';
import { classRootByColorMode, injectThemeTokens } from './testing/theme';

type FakeRenderer = {
  maxSize: number;
  ready: Promise<boolean>;
  render: ReturnType<
    typeof vi.fn<(config: GradientConfig, time: number) => void>
  >;
  resize: ReturnType<typeof vi.fn<(width: number, height: number) => void>>;
  dispose: ReturnType<typeof vi.fn<() => void>>;
};

const haze = vi.hoisted(() => ({
  webgl2: true,
  maxSize: 16384,
  ready: Promise.resolve(true),
  renderers: [] as FakeRenderer[]
}));

vi.mock('hazeglow/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('hazeglow/core')>()),
  createRenderer: () => {
    if (!haze.webgl2) return null;
    const renderer: FakeRenderer = {
      maxSize: haze.maxSize,
      ready: haze.ready,
      render: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn()
    };
    haze.renderers.push(renderer);

    return renderer;
  }
}));

let canvasSize = { width: 0, height: 0 };

const stubCanvasSize = (width: number, height: number) => {
  canvasSize = { width, height };
};

let resizeBand = () => {};

class FakeResizeObserver {
  constructor(callback: () => void) {
    resizeBand = callback;
  }
  observe() {}
  disconnect() {}
}

let pendingFrames = new Map<number, FrameRequestCallback>();
let lastFrameId = 0;

const runFrameAt = (now: number) => {
  const frames = [...pendingFrames.values()];
  pendingFrames = new Map();
  for (const frame of frames) frame(now);
};

let viewportWatchers: FakeIntersectionObserver[] = [];

class FakeIntersectionObserver {
  readonly targets = new Set<Element>();
  constructor(readonly callback: IntersectionObserverCallback) {
    viewportWatchers.push(this);
  }
  observe(target: Element) {
    this.targets.add(target);
  }
  unobserve(target: Element) {
    this.targets.delete(target);
  }
  disconnect() {
    this.targets.clear();
  }
}

const scrollBand = (isIntersecting: boolean) => {
  const canvas = band()?.querySelector('canvas');
  for (const watcher of viewportWatchers) {
    if (!canvas || !watcher.targets.has(canvas)) continue;
    watcher.callback(
      [
        {
          isIntersecting,
          target: canvas
        } as unknown as IntersectionObserverEntry
      ],
      watcher as unknown as IntersectionObserver
    );
  }
};

let tabVisibility: DocumentVisibilityState = 'visible';

const switchTab = (visibility: DocumentVisibilityState) => {
  tabVisibility = visibility;
  document.dispatchEvent(new Event('visibilitychange'));
};

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
let reducedMotion = false;
let reducedMotionListeners: ((event: { matches: boolean }) => void)[] = [];

const preferReducedMotion = (matches: boolean) => {
  reducedMotion = matches;
  for (const listener of reducedMotionListeners) listener({ matches });
};

const stubReducedMotionQuery = () => {
  const matchMedia = window.matchMedia.bind(window);
  vi.stubGlobal('matchMedia', (query: string) => {
    if (query !== REDUCED_MOTION) return matchMedia(query);

    return {
      media: query,
      get matches() {
        return reducedMotion;
      },
      addEventListener: (
        _type: string,
        listener: (event: { matches: boolean }) => void
      ) => reducedMotionListeners.push(listener),
      removeEventListener: (
        _type: string,
        listener: (event: { matches: boolean }) => void
      ) => {
        reducedMotionListeners = reducedMotionListeners.filter(
          (registered) => registered !== listener
        );
      }
    };
  });
};

let mounted: Awaited<ReturnType<typeof mountSuspended>> | undefined;

const mountApp = async (route: string) => {
  mounted = await mountSuspended(App, { route, attachTo: document.body });

  return mounted;
};

const band = () => document.querySelector('header')?.parentElement;

const renderer = () => haze.renderers.at(-1)!;

const themeItem = (name: string) =>
  new DOMWrapper(
    document.querySelector<HTMLElement>(`footer button[aria-label="${name}"]`)
  );

const motionButton = () =>
  band()?.querySelector<HTMLButtonElement>(
    'button[aria-label$="background animation"], button[aria-label$="animación de fondo"]'
  );

const toggleMotion = async () => {
  await new DOMWrapper(motionButton()!).trigger('click');
  await nextTick();
};

const renderedTimes = () =>
  renderer().render.mock.calls.map(([, time]) => time);

const lastDrawnConfig = () => renderer().render.mock.lastCall?.[0];

let removeThemeTokens: () => void;
let stopClassingRoot: () => void;

beforeEach(() => {
  removeThemeTokens = injectThemeTokens();
  stopClassingRoot = classRootByColorMode();
  haze.webgl2 = true;
  haze.maxSize = 16384;
  haze.ready = Promise.resolve(true);
  haze.renderers = [];
  pendingFrames = new Map();
  viewportWatchers = [];
  tabVisibility = 'visible';
  reducedMotion = false;
  reducedMotionListeners = [];
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => tabVisibility
  });
  stubReducedMotionQuery();
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  canvasSize = { width: 0, height: 0 };
  Object.defineProperties(HTMLCanvasElement.prototype, {
    clientWidth: { configurable: true, get: () => canvasSize.width },
    clientHeight: { configurable: true, get: () => canvasSize.height }
  });
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
    lastFrameId += 1;
    pendingFrames.set(lastFrameId, frame);

    return lastFrameId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    pendingFrames.delete(id);
  });
});

afterEach(() => {
  useColorMode().preference = 'system';
  mounted?.unmount();
  mounted = undefined;
  document.body.innerHTML = '';
  stopClassingRoot();
  document.documentElement.className = '';
  removeThemeTokens();
  Reflect.deleteProperty(HTMLCanvasElement.prototype, 'clientWidth');
  Reflect.deleteProperty(HTMLCanvasElement.prototype, 'clientHeight');
  Reflect.deleteProperty(document, 'visibilityState');
  vi.unstubAllGlobals();
});

describe('hero band', () => {
  it.each([
    [
      '/',
      'Frame any website in seconds',
      'Paste a link or drop a screenshot. Halo reads its colours, paints a background to match and sets it in a clean browser frame.'
    ],
    [
      '/es',
      'Enmarca cualquier web en segundos',
      'Pega un enlace o suelta una captura. Halo lee sus colores, pinta un fondo a juego y la coloca en un marco de navegador limpio.'
    ]
  ])(
    'holds the header, the headline and the lede on %s, with the footer below',
    async (route, headline, lede) => {
      await mountApp(route);

      expect(band()?.querySelector('main h1')?.textContent?.trim()).toBe(
        headline
      );
      expect(
        band()?.querySelector('main p.text-prose')?.textContent?.trim()
      ).toBe(lede);
      expect(band()?.nextElementSibling?.tagName).toBe('FOOTER');
    }
  );

  it('keeps the band at least min(100vh, 960px) tall and grows it to the footer on a taller screen', async () => {
    await mountApp('/');

    const sizing = [...band()!.classList].filter((name) =>
      /^(min-h|max-h|h|grow|flex-(1|\[))/.test(name)
    );

    expect(sizing).toHaveLength(2);
    expect(sizing).toEqual(
      expect.arrayContaining(['min-h-[min(100vh,960px)]', 'flex-[1_0_auto]'])
    );
  });

  it('draws the gradient on a hidden canvas behind the content', async () => {
    await mountApp('/');

    const haze = band()?.querySelector('canvas')?.parentElement;

    expect(band()?.classList).toContain('relative');
    expect(band()?.classList).toContain('isolate');
    expect(haze?.getAttribute('aria-hidden')).toBe('true');
    expect(haze?.classList).toContain('-z-10');
    expect(haze?.classList).toContain('absolute');
  });

  it.each([
    ['dark', '#d4f53c', '#16181a', '#000000'],
    ['light', '#c8e636', '#e4e7e8', '#ffffff']
  ])(
    'draws the %s theme in its primary %s and secondary %s on %s',
    async (theme, primary, secondary, background) => {
      useColorMode().preference = theme;
      await mountApp('/');

      await vi.waitFor(() =>
        expect(lastDrawnConfig()).toMatchObject({
          palette: [secondary, primary, primary, primary, secondary, secondary],
          background
        })
      );
    }
  );

  it('redraws the current frame in the new colours when the theme switches', async () => {
    useColorMode().preference = 'dark';
    await mountApp('/');
    runFrameAt(1000);
    runFrameAt(1017);
    renderer().render.mockClear();

    await themeItem('Light theme').trigger('click');

    await vi.waitFor(() =>
      expect(renderer().render.mock.lastCall).toEqual([
        expect.objectContaining({ background: '#ffffff' }),
        expect.closeTo(0.017, 5)
      ])
    );
  });

  it.each([
    ['dark', ['78%', '76%', '45%', '60%']],
    ['light', ['66%', '50%', '18%', '35%']]
  ])(
    'lays the %s scrim over the gradient at the design system alphas',
    async (theme, alphas) => {
      useColorMode().preference = theme;
      await mountApp('/');

      const scrim = band()?.querySelector<HTMLElement>('.hero-scrim');
      const style = getComputedStyle(scrim!);

      expect(scrim?.getAttribute('aria-hidden')).toBe('true');
      expect(
        ['core', 'mid', 'edge', 'top'].map((stop) =>
          style.getPropertyValue(`--scrim-${stop}`).trim()
        )
      ).toEqual(alphas);
    }
  );

  it('shows the solid background until the first frame is ready', async () => {
    let ready!: (isReady: boolean) => void;
    haze.ready = new Promise((resolve) => (ready = resolve));
    await mountApp('/');

    expect(band()?.classList).toContain('bg-background');
    expect(band()?.querySelector('canvas')?.classList).toContain('opacity-0');

    ready(true);

    await vi.waitFor(() =>
      expect(band()?.querySelector('canvas')?.classList).not.toContain(
        'opacity-0'
      )
    );
  });

  it('leaves the solid background with no canvas when WebGL2 is unsupported', async () => {
    haze.webgl2 = false;
    await mountApp('/');

    expect(band()?.classList).toContain('bg-background');
    expect(band()?.querySelector('canvas')).toBeNull();
    expect(band()?.querySelector('main h1')?.textContent?.trim()).toBe(
      'Frame any website in seconds'
    );
  });

  it.each([
    [1280, 800, 1, 16384, [1280, 800]],
    [1280, 800, 2, 16384, [2560, 1600]],
    [1280, 800, 3, 16384, [2560, 1600]],
    [1280, 800, 2, 2048, [2048, 1280]]
  ])(
    'sizes a %ipx × %ipx band at pixel ratio %i with a %ipx limit to %j',
    async (width, height, pixelRatio, maxSize, buffer) => {
      haze.maxSize = maxSize;
      vi.stubGlobal('devicePixelRatio', pixelRatio);
      stubCanvasSize(width, height);
      await mountApp('/');

      expect(renderer().resize.mock.lastCall).toEqual(buffer);
    }
  );

  it('resizes the buffer and redraws when the band changes size', async () => {
    vi.stubGlobal('devicePixelRatio', 1);
    stubCanvasSize(1280, 800);
    await mountApp('/');
    renderer().render.mockClear();

    stubCanvasSize(390, 844);
    resizeBand();

    expect(renderer().resize.mock.lastCall).toEqual([390, 844]);
    expect(renderer().render).toHaveBeenCalledOnce();
  });

  it('disposes the renderer and stops animating on navigating away', async () => {
    await mountApp('/');
    const landing = renderer();

    await navigateTo('/privacy');

    await vi.waitFor(() => expect(landing.dispose).toHaveBeenCalledOnce());
    landing.render.mockClear();
    runFrameAt(1000);
    runFrameAt(1017);
    expect(landing.render).not.toHaveBeenCalled();
  });

  it('animates the gradient at up to 60 frames a second', async () => {
    await mountApp('/');
    renderer().render.mockClear();

    runFrameAt(1000);
    runFrameAt(1017);
    runFrameAt(1020);
    runFrameAt(1034);

    expect(renderedTimes()).toEqual([
      expect.closeTo(0.017, 5),
      expect.closeTo(0.034, 5)
    ]);
  });

  it('stops the loop off screen and carries on from the same frame when the band returns', async () => {
    await mountApp('/');
    runFrameAt(1000);
    runFrameAt(1017);
    renderer().render.mockClear();

    scrollBand(false);
    await nextTick();
    runFrameAt(1034);
    runFrameAt(1051);

    expect(renderer().render).not.toHaveBeenCalled();

    scrollBand(true);
    await nextTick();
    runFrameAt(5000);
    runFrameAt(5017);

    expect(renderedTimes()).toEqual([expect.closeTo(0.034, 5)]);
  });

  it('stops the loop in a hidden tab and carries on from the same frame when it shows again', async () => {
    await mountApp('/');
    runFrameAt(1000);
    runFrameAt(1017);
    renderer().render.mockClear();

    switchTab('hidden');
    await nextTick();
    runFrameAt(1034);
    runFrameAt(1051);

    expect(renderer().render).not.toHaveBeenCalled();

    switchTab('visible');
    await nextTick();
    runFrameAt(5000);
    runFrameAt(5017);

    expect(renderedTimes()).toEqual([expect.closeTo(0.034, 5)]);
  });

  it('draws exactly one still frame and never loops under reduced motion', async () => {
    preferReducedMotion(true);
    await mountApp('/');

    runFrameAt(1000);
    runFrameAt(1017);

    expect(renderedTimes()).toEqual([0]);
    expect(pendingFrames.size).toBe(0);
  });

  it('follows a change to reduced motion while the page is open, both ways', async () => {
    preferReducedMotion(true);
    await mountApp('/');
    renderer().render.mockClear();

    preferReducedMotion(false);
    await nextTick();
    runFrameAt(1000);
    runFrameAt(1017);

    expect(renderedTimes()).toEqual([expect.closeTo(0.017, 5)]);

    preferReducedMotion(true);
    await nextTick();
    runFrameAt(1034);
    runFrameAt(1051);

    expect(renderedTimes()).toEqual([expect.closeTo(0.017, 5)]);
    expect(pendingFrames.size).toBe(0);
  });

  it.each([
    ['/', 'Pause background animation', 'Play background animation'],
    ['/es', 'Pausar la animación de fondo', 'Reproducir la animación de fondo']
  ])(
    'puts a ghost pause button in the band corner on %s, labelled %s then %s',
    async (route, pause, play) => {
      await mountApp(route);

      const button = motionButton();

      expect(button?.parentElement).toBe(band());
      expect(button?.getAttribute('aria-label')).toBe(pause);
      expect(button?.dataset).toMatchObject({
        variant: 'ghost',
        size: 'icon-sm'
      });
      expect(button?.classList).toContain('absolute');
      expect(button?.classList).toContain('right-4');
      expect(button?.classList).toContain('bottom-4');
      expect(button?.classList).toContain('focus-visible:outline-ring');
      expect(button?.tabIndex).toBe(0);
      expect(button?.disabled).toBe(false);

      await toggleMotion();

      expect(motionButton()?.getAttribute('aria-label')).toBe(play);
    }
  );

  it('freezes the current frame on pause and carries on from it on play', async () => {
    await mountApp('/');
    runFrameAt(1000);
    runFrameAt(1017);
    renderer().render.mockClear();

    await toggleMotion();
    runFrameAt(1034);
    runFrameAt(1051);

    expect(renderer().render).not.toHaveBeenCalled();

    await toggleMotion();
    runFrameAt(9000);
    runFrameAt(9017);

    expect(renderedTimes()).toEqual([expect.closeTo(0.034, 5)]);
  });

  it('keeps the pause choice out of cookies and storage', async () => {
    await mountApp('/');
    const entries = (storage: Storage) =>
      Array.from({ length: storage.length }, (_, index) => {
        const key = storage.key(index)!;

        return [key, storage.getItem(key)];
      });
    const stored = () => ({
      cookies: document.cookie,
      local: entries(localStorage),
      session: entries(sessionStorage)
    });
    const before = stored();

    await toggleMotion();

    expect(stored()).toEqual(before);
  });

  it('hides the pause button under reduced motion', async () => {
    preferReducedMotion(true);
    await mountApp('/');

    expect(motionButton()).toBeNull();

    preferReducedMotion(false);
    await nextTick();

    expect(motionButton()).not.toBeNull();

    preferReducedMotion(true);
    await nextTick();

    expect(motionButton()).toBeNull();
  });

  it('hides the pause button when WebGL2 is unsupported', async () => {
    haze.webgl2 = false;
    await mountApp('/');

    expect(motionButton()).toBeNull();
  });

  it('hides the pause button when the gradient fails to start', async () => {
    haze.ready = Promise.resolve(false);
    await mountApp('/');

    await vi.waitFor(() => expect(motionButton()).toBeNull());
  });

  it.each([
    ['paused', () => toggleMotion()],
    ['still under reduced motion', () => preferReducedMotion(true)]
  ])(
    'redraws the %s frame in the new colours when the theme switches',
    async (_state, freeze) => {
      useColorMode().preference = 'dark';
      await mountApp('/');
      runFrameAt(1000);
      runFrameAt(1017);
      await freeze();
      await nextTick();
      renderer().render.mockClear();

      await themeItem('Light theme').trigger('click');

      await vi.waitFor(() =>
        expect(renderer().render.mock.calls).toEqual([
          [
            expect.objectContaining({ background: '#ffffff' }),
            expect.closeTo(0.017, 5)
          ]
        ])
      );
      runFrameAt(1034);
      runFrameAt(1051);
      expect(renderer().render).toHaveBeenCalledOnce();
    }
  );
});
