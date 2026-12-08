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

const relativeLuminance = (hex: string) => {
  const [red, green, blue] = toRgb(hex).map(linear) as Rgb;

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

export const contrast = (one: string, other: string) => {
  const [darker, lighter] = [
    relativeLuminance(one),
    relativeLuminance(other)
  ].sort((first, second) => first - second) as [number, number];

  return (lighter + 0.05) / (darker + 0.05);
};

const gamma = (unit: number) =>
  unit <= 0.0031308 ? 12.92 * unit : 1.055 * unit ** (1 / 2.4) - 0.055;

const oklchToLinear = (lightness: number, amount: number, hue: number) => {
  const a = amount * Math.cos(hue);
  const b = amount * Math.sin(hue);
  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short
  ];
};

const GAMUT_SLACK = 0.0005;

const GAMUT_STEP = 0.004;

const inGamut = (channels: number[]) =>
  channels.every(
    (channel) => channel >= -GAMUT_SLACK && channel <= 1 + GAMUT_SLACK
  );

export const fromOklch = (lightness: number, amount: number, hue: number) => {
  let reduced = amount;
  let channels = oklchToLinear(lightness, reduced, hue);

  while (!inGamut(channels) && reduced > 0) {
    reduced = Math.max(reduced - GAMUT_STEP, 0);
    channels = oklchToLinear(lightness, reduced, hue);
  }

  return toHex(channels.map((channel) => gamma(clamp(channel, 0, 1)) * 255));
};
