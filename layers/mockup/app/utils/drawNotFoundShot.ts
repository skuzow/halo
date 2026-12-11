import type { ShotText } from '#layers/mockup/shared/domain/notFoundShotLayout';
import { loadFont } from '#layers/mockup/app/utils/loadFont';
import { layoutNotFoundShot } from '#layers/mockup/shared/domain/notFoundShotLayout';

const NOT_FOUND_SHOT_SIZE = { width: 1824, height: 892 };

const PAGE_COLOUR = '#0b0b0d';

const NUMBER_COLOUR = '#f4f4f5';

const LABEL_COLOUR = '#8a8a93';

const HEADING_FONT = (size: number) =>
  `650 ${size}px "Bricolage Grotesque", sans-serif`;

const MONO_FONT = (size: number) => `500 ${size}px "JetBrains Mono", monospace`;

const waitForFonts = () =>
  Promise.all([HEADING_FONT(150), MONO_FONT(15)].map((font) => loadFont(font)));

const write = (
  context: OffscreenCanvasRenderingContext2D,
  value: string,
  text: ShotText
) => {
  context.letterSpacing = `${text.tracking}px`;
  context.fillText(value, text.x, text.y);
};

export const drawNotFoundShot = async () => {
  await waitForFonts();

  const { width, height } = NOT_FOUND_SHOT_SIZE;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');

  if (context) {
    const { number, label } = layoutNotFoundShot(NOT_FOUND_SHOT_SIZE);

    context.fillStyle = PAGE_COLOUR;
    context.fillRect(0, 0, width, height);
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillStyle = NUMBER_COLOUR;
    context.font = HEADING_FONT(number.size);
    write(context, '404', number);
    context.fillStyle = LABEL_COLOUR;
    context.font = MONO_FONT(label.size);
    write(context, 'PAGE NOT FOUND', label);
  }

  return createImageBitmap(canvas);
};
