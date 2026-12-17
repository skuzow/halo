import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { watch } from 'vue';

const TAILWIND_CSS = join(
  process.cwd(),
  'layers/base/app/assets/css/tailwind.css'
);

const THEME_BLOCK = /(?:^|\n)(:root,\s*\.dark|\.light) (\{[^}]*\})/g;

const themeBlocksOnEveryDescendant = (css: string) =>
  [...css.matchAll(THEME_BLOCK)]
    .map(([, selector, block]) => {
      const theme = selector!.includes('.dark') ? '.dark' : '.light';

      return `${theme}, ${theme} * ${block}`;
    })
    .join('\n');

export const injectThemeTokens = () => {
  const style = document.createElement('style');
  // why: happy-dom does not inherit custom properties, so each theme block is applied to every descendant of the themed root
  style.textContent = themeBlocksOnEveryDescendant(
    readFileSync(TAILWIND_CSS, 'utf8')
  );
  document.head.appendChild(style);

  return () => style.remove();
};

export const classRootByColorMode = () => {
  const colorMode = useColorMode();
  const root = document.documentElement;

  // why: the color-mode plugin keeps the no-op helper it found before a test could run the inline script, so it never sets the theme class in tests
  return watch(
    () => colorMode.value,
    (theme, previous) => {
      if (previous) root.classList.remove(previous);
      root.classList.add(theme);
    },
    { flush: 'sync', immediate: true }
  );
};
