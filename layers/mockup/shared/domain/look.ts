export type CanvasName = 'og' | '16:9' | '1:1' | '4:5';

export type Style = 'glow' | 'mesh' | 'blur' | 'solid' | 'none';

export type FrameName = 'dark' | 'light' | 'plain';

export type ShadowName = 'none' | 'soft' | 'medium';

export type Look = {
  canvas: CanvasName;
  style: Style;
  accent: number;
  frame: FrameName;
  address: string;
  padding: number;
  radius: number;
  shadow: ShadowName;
};

export type Size = { width: number; height: number };

export const CANVAS_SIZES: Record<CanvasName, Size> = {
  og: { width: 1200, height: 630 },
  '16:9': { width: 1920, height: 1080 },
  '1:1': { width: 1080, height: 1080 },
  '4:5': { width: 1080, height: 1350 }
};

export const DEFAULT_CANVAS: CanvasName = '16:9';

export const defaultLook = (
  accent: number,
  address = '',
  frame: FrameName = 'dark'
): Look => ({
  canvas: DEFAULT_CANVAS,
  style: 'glow',
  accent,
  frame,
  address,
  padding: 12,
  radius: 12,
  shadow: 'medium'
});

export type LookChange = {
  [Key in keyof Look]: [key: Key, value: Look[Key]];
}[keyof Look];
