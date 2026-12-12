export const loadFont = (font: string) =>
  document.fonts.load(font).catch(() => []);
