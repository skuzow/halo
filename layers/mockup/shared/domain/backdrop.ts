import type { Palette } from './palette';
import type { Style } from './look';
import { mix, saturate } from './colour';

export type BackdropRoles = {
  ground: string;
  glows: [string, string, string];
  solid: string;
};

const GLOW_SATURATION = 1.35;

const SOLID_TOWARDS_DARKEST = 0.35;

const DARKEST = 0;

export const backdropRecipe = (
  palette: Palette,
  accent: number,
  style: Style
): BackdropRoles | null => {
  if (style === 'none') return null;

  const ground = palette[DARKEST]!;
  const others = [...palette.keys()].filter(
    (index) => index !== DARKEST && index !== accent
  );
  const [first, second, third] = [accent, ...others].map((index) =>
    saturate(palette[index]!, GLOW_SATURATION)
  );

  return {
    ground,
    glows: [first!, second!, third!],
    solid: mix(first!, ground, SOLID_TOWARDS_DARKEST)
  };
};
