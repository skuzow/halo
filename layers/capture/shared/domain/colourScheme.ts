export const COLOUR_SCHEMES = ['light', 'dark'] as const;

export type ColourScheme = (typeof COLOUR_SCHEMES)[number];

export const findColourScheme = (value: unknown): ColourScheme | undefined =>
  COLOUR_SCHEMES.find((colourScheme) => colourScheme === value);

export const readColourScheme = (asked: unknown): ColourScheme | undefined =>
  asked === undefined ? 'light' : findColourScheme(asked);
