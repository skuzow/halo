import type { BackdropRoles } from '#layers/mockup/shared/domain/backdrop';
import type { MockupLayout, Rect } from '#layers/mockup/shared/domain/layout';
import type { Look, ShadowName, Size } from '#layers/mockup/shared/domain/look';
import type { Shot } from './readShot';
import { backdropRecipe } from '#layers/mockup/shared/domain/backdrop';
import { mix, toRgb } from '#layers/mockup/shared/domain/colour';
import { layoutMockup } from '#layers/mockup/shared/domain/layout';
import { loadFont } from '#layers/mockup/app/utils/loadFont';

export type MockupPainting = Size & {
  look: Look;
  shot: Pick<Shot, 'image' | 'width' | 'height' | 'palette'>;
  background?: string;
};

type Context = CanvasRenderingContext2D;

const BLACK = '#000000';

const WHITE = '#ffffff';

const FRAME_COLOURS = {
  dark: {
    bar: '#1c1c1f',
    pill: '#2c2c30',
    text: '#c7c7cc',
    body: BLACK,
    divider: 'rgba(255, 255, 255, 0.06)'
  },
  light: {
    bar: '#ececee',
    pill: WHITE,
    text: '#4a4a50',
    body: WHITE,
    divider: 'rgba(0, 0, 0, 0.08)'
  }
};

const DOT_COLOURS = ['#ff5f57', '#febc2e', '#28c840'];

const SHADOWS: Record<ShadowName, [number, number, number][]> = {
  medium: [
    [2, 6, 0.18],
    [24, 60, 0.55]
  ],
  soft: [
    [1, 3, 0.12],
    [12, 32, 0.35]
  ],
  none: []
};

const GRAIN_ALPHA = 0.07;

const GRAIN_SIZE = 160;

const ADDRESS_FONT = (size: number) =>
  `500 ${size}px "Instrument Sans", sans-serif`;

const rgba = (hex: string, alpha: number) =>
  `rgba(${toRgb(hex).join(', ')}, ${alpha})`;

const glowEllipse = (
  context: Context,
  { width, height }: Size,
  [x, y, radiusX, radiusY]: [number, number, number, number],
  colour: string,
  alpha: number
) => {
  context.save();
  context.translate(x, y);
  context.scale(radiusX, radiusY);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, rgba(colour, alpha));
  gradient.addColorStop(0.72, rgba(colour, 0));
  context.fillStyle = gradient;
  context.fillRect(
    -x / radiusX,
    -y / radiusY,
    width / radiusX,
    height / radiusY
  );
  context.restore();
};

let grainTile: HTMLCanvasElement | undefined;

const seededNoise = () => {
  let seed = 0x2f6b4a1d;

  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;

    return seed / 2 ** 32;
  };
};

const grain = () => {
  if (grainTile) return grainTile;

  grainTile = document.createElement('canvas');
  grainTile.width = GRAIN_SIZE;
  grainTile.height = GRAIN_SIZE;
  const context = grainTile.getContext('2d');
  if (!context) return grainTile;

  const noise = seededNoise();
  const tile = context.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  for (let index = 0; index < tile.data.length; index += 4) {
    const value = noise() * 255;
    tile.data.fill(value, index, index + 3);
    tile.data[index + 3] = 255;
  }
  context.putImageData(tile, 0, 0);

  return grainTile;
};

const paintGrain = (context: Context, { width, height }: Size) => {
  const pattern = context.createPattern(grain(), 'repeat');
  if (!pattern) return;

  context.save();
  context.globalAlpha = GRAIN_ALPHA;
  context.globalCompositeOperation = 'overlay';
  context.fillStyle = pattern;
  context.fillRect(0, 0, width, height);
  context.restore();
};

const paintGlow = (context: Context, size: Size, roles: BackdropRoles) => {
  const { width, height } = size;
  const [first, second, third] = roles.glows;
  const base = mix(roles.ground, BLACK, 0.3);
  const fade = context.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, base);
  fade.addColorStop(1, mix(base, BLACK, 0.7));
  context.fillStyle = fade;
  context.fillRect(0, 0, width, height);
  glowEllipse(
    context,
    size,
    [width * 0.04, -height * 0.12, width * 0.62, height * 1.05],
    first,
    0.9
  );
  glowEllipse(
    context,
    size,
    [width, -height * 0.04, width * 0.56, height * 0.95],
    second,
    0.8
  );
  glowEllipse(
    context,
    size,
    [width * 0.5, height * 1.2, width * 0.85, height * 0.6],
    third,
    0.4
  );
};

const paintMesh = (context: Context, size: Size, roles: BackdropRoles) => {
  const { width, height } = size;
  const [first, second, third] = roles.glows;
  context.fillStyle = mix(first, WHITE, 0.45);
  context.fillRect(0, 0, width, height);
  glowEllipse(context, size, [0, 0, width * 0.6, height * 0.7], first, 1);
  glowEllipse(
    context,
    size,
    [width, 0, width * 0.55, height * 0.65],
    second,
    1
  );
  glowEllipse(context, size, [0, height, width * 0.6, height * 0.7], third, 1);
  glowEllipse(
    context,
    size,
    [width, height, width * 0.55, height * 0.65],
    mix(second, first, 0.5),
    1
  );
};

const paintBlur = (
  context: Context,
  size: Size,
  roles: BackdropRoles,
  shot: MockupPainting['shot']
) => {
  const { width, height } = size;
  context.fillStyle = mix(roles.ground, BLACK, 0.4);
  context.fillRect(0, 0, width, height);
  const cover = Math.max(width / shot.width, height / shot.height) * 1.4;
  const drawnWidth = shot.width * cover;
  const drawnHeight = shot.height * cover;
  context.save();
  context.filter = `blur(${Math.round(width * 0.08)}px) saturate(1.35) brightness(0.8)`;
  context.drawImage(
    shot.image,
    (width - drawnWidth) / 2,
    (height - drawnHeight) / 2,
    drawnWidth,
    drawnHeight
  );
  context.restore();
};

const paintSolid = (context: Context, size: Size, roles: BackdropRoles) => {
  context.fillStyle = roles.solid;
  context.fillRect(0, 0, size.width, size.height);
};

export const paintBackdrop = (context: Context, painting: MockupPainting) => {
  const { look, shot } = painting;
  const roles = backdropRecipe(shot.palette, look.accent, look.style);
  if (!roles) return;

  if (look.style === 'mesh') paintMesh(context, painting, roles);
  else if (look.style === 'blur') paintBlur(context, painting, roles, shot);
  else if (look.style === 'solid') paintSolid(context, painting, roles);
  else paintGlow(context, painting, roles);

  paintGrain(context, painting);
};

export const paintStyleThumbnail = (
  canvas: HTMLCanvasElement,
  painting: MockupPainting
) => {
  canvas.width = painting.width;
  canvas.height = painting.height;
  const context = canvas.getContext('2d');
  if (!context) return;

  paintBackdrop(context, painting);
};

const roundedRect = (context: Context, rect: Rect, radius: number) => {
  context.beginPath();
  context.roundRect(rect.x, rect.y, rect.width, rect.height, radius);
};

const paintShadow = (
  context: Context,
  layout: MockupLayout,
  painting: MockupPainting,
  fill: string
) => {
  for (const [offsetY, blur, alpha] of SHADOWS[painting.look.shadow]) {
    context.save();
    context.shadowColor = `rgba(0, 0, 0, ${alpha})`;
    context.shadowBlur = blur * layout.scale;
    context.shadowOffsetY = offsetY * layout.scale;
    context.fillStyle = fill;
    roundedRect(context, layout.frame, layout.frame.radius);
    context.fill();
    context.restore();
  }
};

const paintBar = (
  context: Context,
  layout: MockupLayout,
  painting: MockupPainting,
  colours: (typeof FRAME_COLOURS)['dark']
) => {
  const { bar, pill, text } = layout;
  if (!bar) return;

  const divider = Math.max(1, layout.scale);
  context.fillStyle = colours.bar;
  context.fillRect(bar.x, bar.y, bar.width, bar.height);
  context.fillStyle = colours.divider;
  context.fillRect(bar.x, bar.y + bar.height - divider, bar.width, divider);

  layout.dots.forEach((dot, index) => {
    context.beginPath();
    context.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
    context.fillStyle = DOT_COLOURS[index]!;
    context.fill();
  });

  if (pill) {
    roundedRect(context, pill, pill.height / 2);
    context.fillStyle = colours.pill;
    context.fill();
  }

  if (text && painting.look.address) {
    context.font = ADDRESS_FONT(text.size);
    context.fillStyle = colours.text;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(painting.look.address, text.x, text.y, text.maxWidth);
  }
};

const paintFrame = (
  context: Context,
  layout: MockupLayout,
  painting: MockupPainting
) => {
  const colours =
    painting.look.frame === 'light' ? FRAME_COLOURS.light : FRAME_COLOURS.dark;
  const { frame, shot, crop } = layout;

  paintShadow(context, layout, painting, colours.bar);
  context.save();
  roundedRect(context, frame, frame.radius);
  context.clip();
  context.fillStyle = colours.body;
  context.fillRect(frame.x, frame.y, frame.width, frame.height);
  paintBar(context, layout, painting, colours);
  context.drawImage(
    painting.shot.image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    shot.x,
    shot.y,
    shot.width,
    shot.height
  );
  context.restore();
};

const writesAddress = (look: Look) =>
  look.frame !== 'plain' && look.address !== '';

const latestPainting = new WeakMap<HTMLCanvasElement, MockupPainting>();

export const stopPainting = (canvas: HTMLCanvasElement) => {
  latestPainting.delete(canvas);
};

const isClosed = (image: ImageBitmap) => image.width === 0;

export const paintMockup = async (
  canvas: HTMLCanvasElement,
  painting: MockupPainting
): Promise<boolean> => {
  latestPainting.set(canvas, painting);

  if (writesAddress(painting.look)) {
    await loadFont(ADDRESS_FONT(16));
    if (
      latestPainting.get(canvas) !== painting ||
      isClosed(painting.shot.image)
    )
      return false;
  }

  canvas.width = painting.width;
  canvas.height = painting.height;
  const context = canvas.getContext('2d');
  if (!context) return false;

  const layout = layoutMockup({
    size: painting,
    look: painting.look,
    shot: painting.shot,
    measureAddress: (fontSize) => {
      context.font = ADDRESS_FONT(fontSize);

      return context.measureText(painting.look.address).width;
    }
  });

  if (painting.background) {
    context.fillStyle = painting.background;
    context.fillRect(0, 0, painting.width, painting.height);
  }
  paintBackdrop(context, painting);
  paintFrame(context, layout, painting);

  return true;
};
