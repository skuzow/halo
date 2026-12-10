import { describe, expect, it } from 'vitest';
import { pickAccent } from './accent';
import { accentTint } from './accentTint';

describe('pickAccent', () => {
  it('picks the Swatch with the highest OKLab chroma', () => {
    expect(pickAccent(['#000000', '#808080', '#ff0000', '#00ff00'])).toBe(3);
  });

  it('picks the higher chroma even when it is only slightly higher', () => {
    expect(pickAccent(['#000000', '#2a7d94', '#2a809c', '#808080'])).toBe(2);
  });

  it('picks a faint colour the controls take their tint from', () => {
    expect(accentTint('#7a7a98', 'dark')).not.toBeNull();
    expect(pickAccent(['#101010', '#808080', '#7a7a98', '#f0f0f0'])).toBe(2);
  });

  it('picks the darkest Swatch when it is clearly the most colourful', () => {
    expect(pickAccent(['#0000ff', '#ff0000', '#808080', '#808080'])).toBe(0);
  });

  it('checks the darkest Swatch last, so an equal glow wins', () => {
    expect(pickAccent(['#cc2020', '#cc2020', '#808080', '#808080'])).toBe(1);
  });

  it.each([
    ['greys', ['#101010', '#808080', '#a0a0a0', '#f0f0f0']],
    ['near-greys', ['#0e0e12', '#7c7c84', '#a3a0a0', '#eef0ee']]
  ])('falls back to the second Swatch for %s', (_name, palette) => {
    expect(pickAccent(palette)).toBe(1);
  });
});
