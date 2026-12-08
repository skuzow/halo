import type { GradientConfig } from 'hazeglow/core';

const PRIMARY = 'var(--primary, #cfe858)';
const SECONDARY = 'var(--secondary, #16181a)';

export const LANDING_HAZE = {
  version: 1,
  seed: 3582560557,
  shape: 'band',
  center: [0.5, 0.674],
  size: [1, 0.442],
  roundness: 0.533,
  softness: 0.495,
  rotation: 0,
  rampDirection: 0.88,
  angle: 91,
  warp: 0.663,
  warpScale: 0.736,
  palette: [SECONDARY, PRIMARY, PRIMARY, PRIMARY, SECONDARY, SECONDARY],
  background: 'var(--background, #04061c)',
  mesh: [],
  grain: 0.469,
  motion: 'drift',
  speed: 1,
  loop: 0,
  hover: 0,
  hoverMode: 'pull',
  effect: 'none',
  effectSize: 32,
  effectAmount: 0.5
} satisfies GradientConfig;
