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

let pendingFrames: FrameRequestCallback[] = [];

const runFrameAt = (now: number) => {
  const frames = pendingFrames;
  pendingFrames = [];
  for (const frame of frames) frame(now);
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
  pendingFrames = [];
  canvasSize = { width: 0, height: 0 };
  Object.defineProperties(HTMLCanvasElement.prototype, {
    clientWidth: { configurable: true, get: () => canvasSize.width },
    clientHeight: { configurable: true, get: () => canvasSize.height }
  });
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
    pendingFrames.push(frame);

    return pendingFrames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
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

  it('draws the gradient on a hidden canvas behind the content', async () => {
    await mountApp('/');

    const canvas = band()?.querySelector('canvas');

    expect(band()?.classList).toContain('relative');
    expect(band()?.classList).toContain('isolate');
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.classList).toContain('-z-10');
    expect(canvas?.classList).toContain('absolute');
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
});
