import { describe, expect, it } from 'vitest';
import type { CanvasName, Look } from './look';
import { CANVAS_SIZES, defaultLook } from './look';
import { layoutMockup } from './layout';

const OG = { width: 1200, height: 630 };

const rounded = <T>(value: T): T =>
  JSON.parse(
    JSON.stringify(value, (_key, item) =>
      typeof item === 'number' ? Math.round(item * 1000) / 1000 : item
    )
  );

const layout = ({
  size = OG,
  look = {},
  shot,
  measureAddress
}: {
  size?: { width: number; height: number };
  look?: Partial<Look>;
  shot: { width: number; height: number };
  measureAddress?: (fontSize: number) => number;
}) =>
  rounded(
    layoutMockup({
      size,
      look: { ...defaultLook(1), canvas: 'og', ...look },
      shot,
      measureAddress
    })
  );

describe('layoutMockup', () => {
  it('spans the Frame across the padding and crops a tall Shot to its top', () => {
    const { frame, bar, shot, crop } = layout({
      shot: { width: 1000, height: 2000 }
    });

    expect(frame).toEqual({
      x: 144,
      y: 75.6,
      width: 912,
      height: 478.8,
      radius: 12
    });
    expect(bar).toEqual({ x: 144, y: 75.6, width: 912, height: 32.832 });
    expect(shot).toEqual({ x: 144, y: 108.432, width: 912, height: 445.968 });
    expect(crop).toEqual({ x: 0, y: 0, width: 1000, height: 489 });
  });

  it('shrinks the Frame to a short, wide Shot and centres it', () => {
    const { frame, shot, crop } = layout({
      shot: { width: 1600, height: 400 }
    });

    expect(frame).toEqual({
      x: 144,
      y: 184.584,
      width: 912,
      height: 260.832,
      radius: 12
    });
    expect(shot).toEqual({ x: 144, y: 217.416, width: 912, height: 228 });
    expect(crop).toEqual({ x: 0, y: 0, width: 1600, height: 400 });
  });

  it('places the window dots, an empty address pill and its text in the bar', () => {
    const { dots, pill, text } = layout({
      shot: { width: 1600, height: 400 }
    });

    expect(dots).toEqual([
      { x: 161.556, y: 201, radius: 4.788 },
      { x: 177.516, y: 201, radius: 4.788 },
      { x: 193.476, y: 201, radius: 4.788 }
    ]);
    expect(pill).toEqual({
      x: 426.72,
      y: 190.968,
      width: 346.56,
      height: 20.064
    });
    expect(text).toEqual({
      x: 600,
      y: 201.502,
      size: 10.032,
      maxWidth: 324.672
    });
  });

  it('widens the address pill to fit long address text', () => {
    const { pill } = layout({
      look: { address: 'a-long-address.example' },
      shot: { width: 1600, height: 400 },
      measureAddress: (fontSize) => fontSize * 40
    });

    expect(pill).toEqual({
      x: 388.416,
      y: 190.968,
      width: 423.168,
      height: 20.064
    });
  });

  it('keeps an overlong address pill clear of the window dots and bounds its text', () => {
    const { dots, pill, text } = layout({
      look: { address: 'a-very-long-address.example/with/a/deep/path' },
      shot: { width: 1600, height: 400 },
      measureAddress: (fontSize) => fontSize * 400
    });
    const lastDot = dots.at(-1)!;

    expect(pill).toEqual({
      x: 209.208,
      y: 190.968,
      width: 781.584,
      height: 20.064
    });
    expect(pill!.x).toBeGreaterThan(lastDot.x + lastDot.radius);
    expect(text?.maxWidth).toBe(759.696);
  });

  it('draws the Plain Frame with no bar', () => {
    const { frame, bar, dots, pill, text, shot } = layout({
      look: { frame: 'plain' },
      shot: { width: 1600, height: 400 }
    });

    expect(frame).toEqual({
      x: 144,
      y: 201,
      width: 912,
      height: 228,
      radius: 12
    });
    expect(bar).toBeNull();
    expect(dots).toEqual([]);
    expect(pill).toBeNull();
    expect(text).toBeNull();
    expect(shot).toEqual({ x: 144, y: 201, width: 912, height: 228 });
  });

  it.each<Look['frame']>(['dark', 'light'])(
    'gives the %s Frame the same window bar, where Plain gives the Shot the whole Frame',
    (frame) => {
      const windowed = layout({
        look: { frame },
        shot: { width: 1600, height: 400 }
      });
      const plain = layout({
        look: { frame: 'plain' },
        shot: { width: 1600, height: 400 }
      });

      expect(windowed.frame).toEqual({
        x: 144,
        y: 184.584,
        width: 912,
        height: 260.832,
        radius: 12
      });
      expect(windowed.bar).toEqual({
        x: 144,
        y: 184.584,
        width: 912,
        height: 32.832
      });
      expect(windowed.dots).toHaveLength(3);
      expect(windowed.pill).not.toBeNull();
      expect(windowed.shot).toEqual({
        x: 144,
        y: 217.416,
        width: 912,
        height: 228
      });
      expect(plain.shot).toEqual({
        x: plain.frame.x,
        y: plain.frame.y,
        width: plain.frame.width,
        height: plain.frame.height
      });
    }
  );

  it('scales the corner radius and the address text floor with the Canvas', () => {
    const { frame, text } = layout({
      size: { width: 3600, height: 1890 },
      look: { padding: 20 },
      shot: { width: 1600, height: 400 }
    });

    expect(frame.radius).toBe(36);
    expect(text?.size).toBe(24);
  });

  it('lays out a smaller stage as a scaled copy of the Canvas-size layout', () => {
    const look = { address: 'example.com', padding: 4, radius: 20 };
    const shot = { width: 2400, height: 1200 };
    const measureAddress = (fontSize: number) => fontSize * 6;
    const full = layout({ look, shot, measureAddress });
    const stage = layout({
      size: { width: 240, height: 126 },
      look,
      shot,
      measureAddress
    });

    expect(full.scale).toBe(1);
    expect(stage.scale).toBe(0.2);
    expect(stage.frame.radius).toBe(4);
    expect(stage.bar?.height).toBeCloseTo(full.bar!.height * 0.2, 3);
    expect(stage.dots[0]?.radius).toBeCloseTo(full.dots[0]!.radius * 0.2, 3);
    expect(stage.pill?.width).toBeCloseTo(full.pill!.width * 0.2, 3);
    expect(stage.text?.size).toBeCloseTo(full.text!.size * 0.2, 3);
    expect(stage.shot.height).toBeCloseTo(full.shot.height * 0.2, 3);
  });

  it.each<
    [
      CanvasName,
      number,
      { x: number; y: number; width: number; height: number }
    ]
  >([
    ['og', 0, { x: 0, y: 0, width: 1200, height: 630 }],
    ['og', 20, { x: 240, y: 126, width: 720, height: 378 }],
    ['16:9', 0, { x: 0, y: 0, width: 1920, height: 1080 }],
    ['16:9', 20, { x: 384, y: 216, width: 1152, height: 648 }],
    ['1:1', 0, { x: 0, y: 0, width: 1080, height: 1080 }],
    ['1:1', 20, { x: 216, y: 216, width: 648, height: 648 }],
    ['4:5', 0, { x: 0, y: 0, width: 1080, height: 1350 }],
    ['4:5', 20, { x: 216, y: 270, width: 648, height: 810 }]
  ])(
    'insets the Frame on the %s Canvas by %i% padding',
    (canvas, padding, expected) => {
      const { frame, shot } = layout({
        size: CANVAS_SIZES[canvas],
        look: { canvas, padding, frame: 'plain', radius: 0 },
        shot: { width: 1000, height: 5000 }
      });

      expect(frame).toEqual({ ...expected, radius: 0 });
      expect(shot).toEqual(expected);
    }
  );

  it.each([
    [0, { x: 0, y: 165, width: 1200, height: 300 }],
    [20, { x: 240, y: 225, width: 720, height: 180 }]
  ])('centres a short Shot inside %i% padding', (padding, expected) => {
    const { frame } = layout({
      look: { padding, frame: 'plain', radius: 0 },
      shot: { width: 1200, height: 300 }
    });

    expect(frame).toEqual({ ...expected, radius: 0 });
  });
});
