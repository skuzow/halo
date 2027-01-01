import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const readTailwindCss = () =>
  readFileSync(
    join(process.cwd(), 'layers/base/app/assets/css/tailwind.css'),
    'utf8'
  );
