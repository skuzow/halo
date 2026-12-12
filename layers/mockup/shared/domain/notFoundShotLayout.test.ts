import { describe, expect, it } from 'vitest';
import { layoutNotFoundShot } from './notFoundShotLayout';

describe('layoutNotFoundShot', () => {
  it('centres a tightly tracked 404 just below the middle with a loosely tracked label under it', () => {
    const { number, label } = layoutNotFoundShot({ width: 1824, height: 892 });

    expect(number).toEqual({
      size: 292,
      x: 912,
      y: expect.closeTo(510.24),
      tracking: expect.closeTo(-11.68)
    });
    expect(label).toEqual({
      size: 29,
      x: 912,
      y: expect.closeTo(585.64),
      tracking: expect.closeTo(1.16)
    });
  });
});
