import { compile } from 'tailwindcss';

const REGISTERED_PROPERTY =
  /@property (--[\w-]+) \{[^}]*initial-value: ([^;]+);/g;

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
  const { build } = await compile('@tailwind utilities;');
  const css = build(classesInUse());
  const style = document.createElement('style');
  // why: happy-dom ignores @property, so its initial values are set on every element
  style.textContent = `* { ${initialValues(css)} }\n${css}`;
  document.head.appendChild(style);

  return () => style.remove();
};
