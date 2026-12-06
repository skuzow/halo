import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

const lintImport = async (filePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath });

  return result!.messages
    .filter(({ ruleId }) => ruleId !== '@typescript-eslint/no-unused-vars')
    .map(({ message }) => message);
};

const LAYER_FILE = 'layers/base/server/infrastructure/fixture.ts';

const LAYER_TEST_FILE = 'layers/base/server/infrastructure/fixture.test.ts';

const rootImportRejected = [
  expect.stringContaining('Layers cannot import the root app')
];

describe('layer boundaries', () => {
  it.each([
    "import config from '../../../../app/app.config';",
    "export * from '../../../../shared/types';",
    "const page = import('../../../../app/pages/index.vue');",
    "import { setupTestServer } from '../../../../server/testing/server';"
  ])('rejects a relative import into root: %s', async (code) => {
    expect(await lintImport(LAYER_FILE, code)).toEqual(rootImportRejected);
  });

  it.each([
    "import config from '~/app.config';",
    "import config from '@/app.config';",
    "import config from '~~/app/app.config';",
    "import config from '@@/app/app.config';",
    "import type { Mockup } from '#shared/types/mockup';",
    "import { capture } from '#server/application/capture';",
    "import { setupTestServer } from '~~/server/testing/server';"
  ])('rejects a root alias: %s', async (code) => {
    expect(await lintImport(LAYER_FILE, code)).toEqual(rootImportRejected);
  });

  it('allows relative imports inside the own layer', async () => {
    const messages = await lintImport(
      LAYER_FILE,
      [
        "import { palette } from './palette';",
        "import type { Swatch } from '../../shared/domain/swatch.type';",
        "import { cn } from '#layers/base/app/lib/utils';"
      ].join('\n')
    );

    expect(messages).toEqual([]);
  });

  it.each([
    "import { setupTestServer } from '../../../../server/testing/server';",
    "import { setupTestServer } from '~~/server/testing/server';"
  ])(
    'allows a layer test to import the root test harness: %s',
    async (code) => {
      expect(await lintImport(LAYER_TEST_FILE, code)).toEqual([]);
    }
  );

  it('rejects a layer test importing root outside the test harness', async () => {
    const messages = await lintImport(
      LAYER_TEST_FILE,
      "import config from '../../../../app/app.config';"
    );

    expect(messages).toEqual(rootImportRejected);
  });

  it('leaves root free to import a layer', async () => {
    const messages = await lintImport(
      'app/fixture.ts',
      "import { cn } from '../layers/base/app/lib/utils';"
    );

    expect(messages).toEqual([]);
  });
});
