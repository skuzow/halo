import type { Size } from './look';

export type ShotText = { size: number; x: number; y: number; tracking: number };

export const layoutNotFoundShot = ({ width, height }: Size) => {
  const numberSize = Math.round(width * 0.16);
  const labelSize = Math.round(width * 0.016);
  const baseline = height / 2 + numberSize * 0.22;

  const number: ShotText = {
    size: numberSize,
    x: width / 2,
    y: baseline,
    tracking: -0.04 * numberSize
  };

  const label: ShotText = {
    size: labelSize,
    x: width / 2,
    y: baseline + labelSize * 2.6,
    tracking: 0.04 * labelSize
  };

  return { number, label };
};
