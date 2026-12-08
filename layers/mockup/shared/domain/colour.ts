export type Rgb = [number, number, number];

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

export const toRgb = (hex: string): Rgb => {
  const value = Number.parseInt(hex.replace('#', '').slice(0, 6), 16) || 0;

  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

export const toHex = (rgb: readonly number[]) =>
  `#${rgb
    .map((channel) =>
      Math.round(clamp(channel, 0, 255))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;

export const mix = (from: string, to: string, amount: number) => {
  const start = toRgb(from);
  const end = toRgb(to);

  return toHex(
    start.map((channel, index) => channel + (end[index]! - channel) * amount)
  );
};

export const saturate = (hex: string, factor: number) => {
  const rgb = toRgb(hex);
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;

  return toHex(rgb.map((channel) => grey + (channel - grey) * factor));
};

export const saturation = (rgb: Rgb) => {
  const highest = Math.max(...rgb);

  return highest === 0 ? 0 : (highest - Math.min(...rgb)) / highest;
};

export const brightness = (hex: string) => {
  const [red, green, blue] = toRgb(hex);

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const linear = (channel: number) => {
  const unit = channel / 255;

  return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
};

export const toOklab = (hex: string): Rgb => {
  const [red, green, blue] = toRgb(hex).map(linear) as Rgb;
  const long = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue
  );
  const medium = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue
  );
  const short = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue
  );

  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short
  ];
};

export const chroma = (hex: string) => {
  const [, a, b] = toOklab(hex);

  return Math.hypot(a, b);
};
