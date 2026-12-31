export const COLOUR_SCHEMES = ['light', 'dark'] as const;

export type ColourScheme = (typeof COLOUR_SCHEMES)[number];

export const readColourScheme = (asked: unknown): ColourScheme | undefined =>
  asked === undefined
    ? 'light'
    : COLOUR_SCHEMES.find((colourScheme) => colourScheme === asked);
