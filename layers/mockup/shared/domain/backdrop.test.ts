import { describe, expect, it } from 'vitest';
import { backdropRecipe } from './backdrop';

const PALETTE = ['#101010', '#804020', '#2060c0', '#c0c040'];

describe('backdropRecipe', () => {
  it('leads Glow with the Accent, grounds it on the darkest Swatch and saturates the glows', () => {
    expect(backdropRecipe(PALETTE, 2, 'glow')).toEqual({
      ground: '#101010',
      glows: ['#065cde', '#933c11', '#cfcf22'],
      solid: '#0a4196'
    });
  });

  it('keeps the darkest Swatch as the ground when it is also the Accent', () => {
    expect(backdropRecipe(PALETTE, 0, 'glow')).toEqual({
      ground: '#101010',
      glows: ['#101010', '#933c11', '#065cde'],
      solid: '#101010'
    });
  });

  it('leads Mesh with the Accent as its first corner glow, like Glow', () => {
    expect(backdropRecipe(PALETTE, 1, 'mesh')).toMatchObject({
      ground: '#101010',
      glows: ['#933c11', '#065cde', '#cfcf22']
    });
  });

  it('grounds Blur on the darkest Swatch', () => {
    expect(backdropRecipe(PALETTE, 3, 'blur')?.ground).toBe('#101010');
  });

  it('bases the Solid fill on the Accent, darkened towards the ground', () => {
    expect(backdropRecipe(PALETTE, 3, 'solid')?.solid).toBe('#8c8c1c');
  });

  it('gives None nothing to paint', () => {
    expect(backdropRecipe(PALETTE, 2, 'none')).toBeNull();
  });
});
