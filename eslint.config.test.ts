import { ESLint } from 'eslint';
import { getFileInfo } from 'prettier';
import { beforeAll, describe, expect, it } from 'vitest';

const eslint = new ESLint();

const lint = async (filePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath });

  return result!.messages
    .filter(({ ruleId }) => ruleId !== '@typescript-eslint/no-unused-vars')
    .map(({ ruleId, message }) => ({ ruleId, message }));
};

const LAYER_FILE = 'layers/base/server/infrastructure/fixture.ts';

const LAYER_TEST_FILE = 'layers/base/server/infrastructure/fixture.test.ts';

const rootImportRejected = [
  {
    ruleId: expect.any(String),
    message: expect.stringContaining('Layers cannot import the root app')
  }
];

const ESLINT_START_TIMEOUT = 60_000;

beforeAll(async () => {
  await lint(LAYER_FILE, '');
}, ESLINT_START_TIMEOUT);

describe('layer boundaries', () => {
  it.each([
    "import config from '../../../../app/app.config';",
    "export * from '../../../../shared/types';",
    "const page = import('../../../../app/pages/index.vue');",
    'const page = import(`../../../../app/pages/index.vue`);',
    "import { setupTestServer } from '../../../../server/testing/server';"
  ])('rejects a relative import into root: %s', async (code) => {
    expect(await lint(LAYER_FILE, code)).toEqual(rootImportRejected);
  });

  it.each([
    "import config from '~/app.config';",
    "import config from '@/app.config';",
    "import config from '~~/app/app.config';",
    "import config from '@@/app/app.config';",
    "import type { Mockup } from '#shared/types/mockup';",
    "import { capture } from '#server/application/capture';",
    "import { setupTestServer } from '~~/server/testing/server';",
    "const app = import('~/app.vue');",
    "const page = import('~~/app/pages/index.vue');",
    "const types = import('#shared/types/mockup');",
    'const app = import(`~/app.vue`);'
  ])('rejects a root alias: %s', async (code) => {
    expect(await lint(LAYER_FILE, code)).toEqual(rootImportRejected);
  });

  it('allows relative imports inside the own layer', async () => {
    const messages = await lint(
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
    "import { setupTestServer } from '~~/server/testing/server';",
    "const harness = import('~~/server/testing/server');"
  ])(
    'allows a layer test to import the root test harness: %s',
    async (code) => {
      expect(await lint(LAYER_TEST_FILE, code)).toEqual([]);
    }
  );

  it.each([
    "import config from '../../../../app/app.config';",
    "import app from '~~/server/testing/../../app/app.vue';",
    "import app from '~~/server/testing/fixtures/../../../app/app.vue';",
    "const app = import('~~/server/testing/../../app/app.vue');"
  ])(
    'rejects a layer test importing root outside the test harness: %s',
    async (code) => {
      expect(await lint(LAYER_TEST_FILE, code)).toEqual(rootImportRejected);
    }
  );

  it('rejects base importing the mockup layer above it', async () => {
    const messages = await lint(
      LAYER_FILE,
      "import { handOffSource } from '#layers/mockup/app/utils/handOffSource';"
    );

    expect(messages).toEqual([
      {
        ruleId: expect.any(String),
        message: expect.stringContaining('cannot import capture or mockup')
      }
    ]);
  });

  it.each([
    "import { handOffSource } from '#layers/mockup/app/utils/handOffSource';",
    "import type { Source } from '../../../mockup/shared/domain/source';",
    "const source = import('#layers/mockup/shared/domain/source');"
  ])(
    'rejects capture importing the mockup layer above it: %s',
    async (code) => {
      const messages = await lint(
        'layers/capture/shared/domain/fixture.ts',
        code
      );

      expect(messages).toEqual([
        {
          ruleId: expect.any(String),
          message: expect.stringContaining('cannot import mockup')
        }
      ]);
    }
  );

  it('lets the mockup layer import capture below it', async () => {
    const messages = await lint(
      'layers/mockup/app/utils/fixture.ts',
      "import { readWebAddress } from '#layers/capture/shared/domain/webAddress';"
    );

    expect(messages).toEqual([]);
  });

  it('lets the mockup layer import base below it', async () => {
    const messages = await lint(
      'layers/mockup/app/utils/fixture.ts',
      "import { cn } from '#layers/base/app/lib/utils';"
    );

    expect(messages).toEqual([]);
  });

  it('leaves root free to import a layer', async () => {
    const messages = await lint(
      'app/fixture.ts',
      "import { cn } from '../layers/base/app/lib/utils';"
    );

    expect(messages).toEqual([]);
  });
});

const commentBanned = {
  ruleId: 'halo-comments/no-comments',
  message: expect.stringContaining('ADR-0006')
};

const reasonMissing = {
  ruleId: 'halo-comments/directive-reason',
  message: expect.stringContaining('ADR-0006')
};

describe('comments', () => {
  it.each([
    ['a line comment', '// the answer\nexport const answer = 42;\n'],
    ['a block comment', '/* the answer */\nexport const answer = 42;\n'],
    ['a JSDoc block', '/**\n * The answer.\n */\nexport const answer = 42;\n']
  ])('rejects %s in a TypeScript file', async (_, code) => {
    const messages = await lint('layers/base/app/utils/fixture.ts', code);

    expect(messages).toEqual([commentBanned]);
  });

  it('allows a why: comment in a TypeScript file', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// why: Safari rounds canvas sizes down\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([]);
  });

  it.each([
    ['a test', 'app/fixture.test.ts'],
    ['a script', 'scripts/new-tool/fixture.mjs'],
    ['a root config', 'fixture.config.ts']
  ])('rejects a comment in %s', async (_, filePath) => {
    const messages = await lint(
      filePath,
      '// the answer\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('rejects an HTML comment in a Vue template', async () => {
    const messages = await lint(
      'app/components/FixtureCard.vue',
      '<template>\n  <!-- the answer -->\n  <p>42</p>\n</template>\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('rejects a comment in a Vue script block', async () => {
    const messages = await lint(
      'app/components/FixtureCard.vue',
      '<script lang="ts" setup>\n// the answer\nconst answer = 42;\n</script>\n\n<template>\n  <p>{{ answer }}</p>\n</template>\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('allows a why: comment in a Vue template', async () => {
    const messages = await lint(
      'app/components/FixtureCard.vue',
      '<template>\n  <!-- why: Safari drops the gap otherwise -->\n  <p>42</p>\n</template>\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects a comment in a CSS file', async () => {
    const messages = await lint(
      'layers/base/app/assets/css/fixture.css',
      '/* the brand colour */\n.brand {\n  color: red;\n}\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('allows a why: comment in a CSS file', async () => {
    const messages = await lint(
      'layers/base/app/assets/css/fixture.css',
      '/* why: contrast stays above 4.5:1 on the card */\n.brand {\n  color: red;\n}\n'
    );

    expect(messages).toEqual([]);
  });

  it('parses Tailwind at-rules in a CSS file', async () => {
    const messages = await lint(
      'layers/base/app/assets/css/fixture.css',
      "@import 'tailwindcss';\n\n@theme {\n  --color-brand: red;\n}\n\n.brand {\n  @apply text-brand;\n}\n"
    );

    expect(messages).toEqual([]);
  });
});

describe('tool directives', () => {
  it('allows a directive that gives its reason', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the payload is untyped JSON\nexport const payload: any = {};\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects a directive without a reason', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// eslint-disable-next-line @typescript-eslint/no-explicit-any\nexport const payload: any = {};\n'
    );

    expect(messages).toEqual([reasonMissing]);
  });

  it('allows a TypeScript directive that gives its reason', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// @ts-expect-error -- the fixture checks a wrong type\nexport const answer: string = 42;\n'
    );

    expect(messages).toEqual([]);
  });

  it('allows prettier-ignore, which cannot carry a reason', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// prettier-ignore\nexport const grid = [1,0,\n  0,1];\n'
    );

    expect(messages).toEqual([]);
  });

  it('rejects a TypeScript directive that gives its reason without --', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// @ts-expect-error the fixture checks a wrong type\nexport const answer: string = 42;\n'
    );

    expect(messages).toEqual([reasonMissing]);
  });

  it('rejects a Vue template directive without a reason', async () => {
    const messages = await lint(
      'app/components/FixtureCard.vue',
      '<!-- eslint-disable vue/require-default-prop -->\n<script lang="ts" setup>\ndefineProps<{ label?: string }>();\n</script>\n\n<template>\n  <p>{{ label }}</p>\n</template>\n'
    );

    expect(messages).toEqual([reasonMissing]);
  });

  it('treats a line comment that starts with global as a comment', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// global $fetch drops cookies\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('rejects a directive that suppresses nothing', async () => {
    const messages = await lint(
      'layers/base/app/utils/fixture.ts',
      '// eslint-disable-next-line no-console -- logs on purpose\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([
      {
        ruleId: null,
        message: expect.stringContaining('Unused eslint-disable directive')
      }
    ]);
  });
});

describe('Vue style blocks', () => {
  it('rejects a style block, whose comments the comment rule cannot read', async () => {
    const messages = await lint(
      'app/components/FixtureCard.vue',
      '<template>\n  <p class="brand">42</p>\n</template>\n\n<style>\n/* the brand colour */\n.brand {\n  color: red;\n}\n</style>\n'
    );

    expect(messages).toEqual([
      {
        ruleId: 'vue/no-restricted-block',
        message: expect.stringContaining('Tailwind')
      }
    ]);
  });
});

describe('workflow scripts', () => {
  it('leaves out a workflow script, whose top-level return ESLint cannot parse', async () => {
    expect(await eslint.isPathIgnored('.claude/workflows/fixture.js')).toBe(
      true
    );
  });

  it('lints the test of a workflow script', async () => {
    const messages = await lint(
      '.claude/workflows/fixture.test.ts',
      '// the answer\nexport const answer = 42;\n'
    );

    expect(messages).toEqual([commentBanned]);
  });

  it('keeps a workflow script under Prettier', async () => {
    const { ignored } = await getFileInfo('.claude/workflows/fixture.js', {
      ignorePath: '.prettierignore'
    });

    expect(ignored).toBe(false);
  });
});
