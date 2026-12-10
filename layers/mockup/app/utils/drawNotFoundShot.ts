export const NOT_FOUND_SHOT_SIZE = { width: 1824, height: 892 };

const PAGE = '#0b0b0d';

const NUMBER_COLOUR = '#f4f4f5';

const LABEL_COLOUR = '#8a8a93';

const HEADING_FONT = (size: number) =>
  `650 ${size}px "Bricolage Grotesque", sans-serif`;

const MONO_FONT = (size: number) => `500 ${size}px "JetBrains Mono", monospace`;

const waitForFonts = () =>
  Promise.all(
    [HEADING_FONT(150), MONO_FONT(15)].map((font) =>
      document.fonts.load(font).catch(() => [])
    )
  );

const writeSpaced = (
  context: OffscreenCanvasRenderingContext2D,
  text: string,
  [x, y]: [number, number],
  tracking: number
) => {
  context.letterSpacing = `${tracking}px`;
  context.fillText(text, x, y);
};

export const drawNotFoundShot = async () => {
  await waitForFonts();

  const { width, height } = NOT_FOUND_SHOT_SIZE;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');

  if (context) {
    const number = Math.round(width * 0.16);
    const label = Math.round(width * 0.016);
    const baseline = height / 2 + number * 0.22;

    context.fillStyle = PAGE;
    context.fillRect(0, 0, width, height);
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillStyle = NUMBER_COLOUR;
    context.font = HEADING_FONT(number);
    writeSpaced(context, '404', [width / 2, baseline], -0.04 * number);
    context.fillStyle = LABEL_COLOUR;
    context.font = MONO_FONT(label);
    writeSpaced(
      context,
      'PAGE NOT FOUND',
      [width / 2, baseline + label * 2.6],
      0.04 * label
    );
  }

  return createImageBitmap(canvas);
};
