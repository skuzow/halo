import { readFileSync } from 'node:fs';
import { compile } from 'tailwindcss';

const TAILWIND_CSS = 'layers/base/app/assets/css/tailwind.css';

const REGISTERED_PROPERTY =
  /@property (--[\w-]+) \{[^}]*initial-value: ([^;]+);/g;

const FOCUS_RING_UTILITY = /^@utility focus-ring \{.*?^\}/ms;

const focusRingUtility = () => {
  const [utility] =
    readFileSync(TAILWIND_CSS, 'utf8').match(FOCUS_RING_UTILITY) ?? [];

  if (!utility) throw new Error('tailwind.css has no focus-ring utility');

  return utility;
};

const initialValues = (css: string) =>
  [...css.matchAll(REGISTERED_PROPERTY)]
    .map(([, property, value]) => `${property}: ${value};`)
    .join(' ');

const classesInUse = () => [
  ...new Set(
    [...document.querySelectorAll('[class]')].flatMap((element) => [
      ...element.classList
    ])
  )
];

export const injectUtilityStyles = async () => {
  const { build } = await compile(
    `${focusRingUtility()}\n@tailwind utilities;`
  );
  const css = build(classesInUse());
  const style = document.createElement('style');
  // why: happy-dom ignores @property, so its initial values are set on every element
  style.textContent = `* { ${initialValues(css)} }\n${css}`;
  document.head.appendChild(style);

  return () => style.remove();
};
