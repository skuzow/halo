import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

const lint = async (filePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath });

  return result!.messages.map(({ ruleId, message }) => ({ ruleId, message }));
};

const commentBanned = {
  ruleId: 'halo/no-comments',
  message: expect.stringContaining('ADR-0006')
};

const reasonMissing = {
  ruleId: 'halo/directive-reason',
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
