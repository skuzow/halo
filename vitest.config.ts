import { fileURLToPath } from 'node:url';
import { defineVitestProject } from '@nuxt/test-utils/config';
import { configDefaults, defineConfig } from 'vitest/config';

const resolvePath = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

const layerAliases = [
  { find: /^#layers\/([\w-]+)/, replacement: `${resolvePath('./layers')}/$1` }
];

export default defineConfig({
  test: {
    projects: [
      {
        resolve: {
          alias: layerAliases
        },
        test: {
          name: 'unit',
          environment: 'node',
          include: [
            '{app,shared}/**/*.test.ts',
            'layers/*/{app,shared}/**/*.test.ts',
            'eslint.comments.test.ts'
          ],
          exclude: [...configDefaults.exclude, '**/*.nuxt.test.ts'],
          passWithNoTests: true
        }
      },
      await defineVitestProject({
        test: {
          name: 'nuxt',
          environment: 'nuxt',
          include: ['app/**/*.nuxt.test.ts', 'layers/*/app/**/*.nuxt.test.ts']
        }
      })
    ]
  }
});
