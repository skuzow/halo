import { describe, expect, it } from 'vitest';
import type { Look } from './look';
import { defaultLook } from './look';
import { layoutMockup } from './layout';

const OG = { width: 1200, height: 630 };

const rounded = <T>(value: T): T =>
  JSON.parse(
    JSON.stringify(value, (_key, item) =>
      typeof item === 'number' ? Math.round(item * 1000) / 1000 : item
    )
  );

const layout = ({
  look = {},
  shot,
  scale = 1,
  measureAddress
}: {
  look?: Partial<Look>;
  shot: { width: number; height: number };
  scale?: number;
  measureAddress?: (fontSize: number) => number;
}) =>
  rounded(
    layoutMockup({
      size: OG,
      look: { ...defaultLook(1), ...look },
      shot,
      scale,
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
    expect(text).toEqual({ x: 600, y: 201.502, size: 10.032 });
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

  it('scales the bar floors and corner radius by the pixel scale', () => {
    const { frame, bar, dots, pill, text } = layout({
      scale: 3,
      shot: { width: 1600, height: 400 }
    });

    expect(frame.radius).toBe(36);
    expect(bar?.height).toBe(66);
    expect(dots[0]?.radius).toBe(9);
    expect(dots[1]!.x - dots[0]!.x).toBe(30);
    expect(pill?.height).toBe(42);
    expect(text?.size).toBe(24);
  });

  it.each([
    [0, { x: 0, y: 165, width: 1200, height: 300 }],
    [20, { x: 240, y: 225, width: 720, height: 180 }]
  ])('insets the Frame by %i% padding', (padding, expected) => {
    const { frame } = layout({
      look: { padding, frame: 'plain', radius: 0 },
      shot: { width: 1200, height: 300 }
    });

    expect(frame).toEqual({ ...expected, radius: 0 });
  });
});
