import type { Look, Size } from './look';
import { CANVAS_SIZES } from './look';

export type Rect = { x: number; y: number; width: number; height: number };

export type Dot = { x: number; y: number; radius: number };

export type AddressText = {
  x: number;
  y: number;
  size: number;
  maxWidth: number;
};

export type MockupLayout = {
  frame: Rect & { radius: number };
  bar: Rect | null;
  dots: Dot[];
  pill: Rect | null;
  text: AddressText | null;
  shot: Rect;
  crop: Rect;
  scale: number;
};

export type MockupLayoutInput = {
  size: Size;
  look: Look;
  shot: Size;
  measureAddress?: (fontSize: number) => number;
};

const DOT_COUNT = 3;

const TEXT_BASELINE_NUDGE = 0.05;

const barPart =
  (floor: number, share: number) => (scale: number, frameWidth: number) =>
    Math.max(floor * scale, (share * frameWidth) / 100);

const BAR = {
  height: barPart(22, 3.6),
  dot: barPart(6, 1.05),
  dotGap: barPart(4, 0.7),
  dotInset: barPart(8, 1.4),
  fontSize: barPart(8, 1.1),
  pillHeight: barPart(14, 2.2),
  pillInset: barPart(8, 1.2),
  pillMinWidth: barPart(0, 38)
};

const dotsIn = (bar: Rect, scale: number): Dot[] => {
  const size = BAR.dot(scale, bar.width);
  const gap = BAR.dotGap(scale, bar.width);
  const inset = BAR.dotInset(scale, bar.width);

  return Array.from({ length: DOT_COUNT }, (_, index) => ({
    x: bar.x + inset + size / 2 + index * (size + gap),
    y: bar.y + bar.height / 2,
    radius: size / 2
  }));
};

const pillMaxWidth = (bar: Rect, dots: Dot[], inset: number) => {
  const lastDot = dots.at(-1);
  const dotsEnd = lastDot ? lastDot.x + lastDot.radius - bar.x : 0;

  return bar.width - 2 * (dotsEnd + inset);
};

const addressIn = (
  bar: Rect,
  scale: number,
  dots: Dot[],
  measureAddress: (fontSize: number) => number
) => {
  const size = BAR.fontSize(scale, bar.width);
  const height = BAR.pillHeight(scale, bar.width);
  const inset = BAR.pillInset(scale, bar.width);
  const width = Math.min(
    pillMaxWidth(bar, dots, inset),
    Math.max(
      BAR.pillMinWidth(scale, bar.width),
      measureAddress(size) + 2 * inset
    )
  );
  const middle = bar.y + bar.height / 2;

  return {
    pill: {
      x: bar.x + (bar.width - width) / 2,
      y: bar.y + (bar.height - height) / 2,
      width,
      height
    },
    text: {
      x: bar.x + bar.width / 2,
      y: middle + size * TEXT_BASELINE_NUDGE,
      size,
      maxWidth: width - 2 * inset
    }
  };
};

export const layoutMockup = ({
  size,
  look,
  shot,
  measureAddress = () => 0
}: MockupLayoutInput): MockupLayout => {
  const scale = size.width / CANVAS_SIZES[look.canvas].width;
  const insetX = (size.width * look.padding) / 100;
  const insetY = (size.height * look.padding) / 100;
  const width = size.width - 2 * insetX;
  const room = size.height - 2 * insetY;
  const barHeight = look.frame === 'plain' ? 0 : BAR.height(scale, width);
  const shotHeight = (width * shot.height) / shot.width;
  const height = Math.min(barHeight + shotHeight, room);
  const top = insetY + (room - height) / 2;
  const visibleShotHeight = height - barHeight;
  const bar = barHeight
    ? { x: insetX, y: top, width, height: barHeight }
    : null;
  const dots = bar ? dotsIn(bar, scale) : [];
  const address = bar ? addressIn(bar, scale, dots, measureAddress) : null;

  return {
    frame: { x: insetX, y: top, width, height, radius: look.radius * scale },
    bar,
    dots,
    pill: address?.pill ?? null,
    text: address?.text ?? null,
    shot: {
      x: insetX,
      y: top + barHeight,
      width,
      height: visibleShotHeight
    },
    crop: {
      x: 0,
      y: 0,
      width: shot.width,
      height: (visibleShotHeight * shot.width) / width
    },
    scale
  };
};
