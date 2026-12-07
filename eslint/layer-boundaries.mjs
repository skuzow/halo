import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const LAYERS_LOWEST_FIRST = ['base'];

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const ROOT_APP_ALIASES = ['~', '@', '~~', '@@', '#shared', '#server'];

const TEST_HARNESS_PATH = ['server', 'testing'];

const ROOT_IMPORT_MESSAGE =
  'Layers cannot import the root app; import from your own layer or a lower one through #layers/<name> (ADR-0001).';

const higherLayersMessage = (higherLayers) =>
  `Dependencies point root → ${[...LAYERS_LOWEST_FIRST].reverse().join(' → ')}, so this layer cannot import ${higherLayers.join(' or ')} (ADR-0001).`;

const rootAliasesPattern = ({ allowTestHarness }) => ({
  regex: `^(${ROOT_APP_ALIASES.map((alias) =>
    allowTestHarness && alias === '~~'
      ? `~~(?!/${TEST_HARNESS_PATH.join('/')}/(?!(?:.*/)?\\.\\.(?:/|$)))`
      : alias
  ).join('|')})(/|$)`,
  message: ROOT_IMPORT_MESSAGE
});

const higherLayersPattern = (higherLayers) => ({
  regex: `^#layers/(${higherLayers.join('|')})(/|$)`,
  message: higherLayersMessage(higherLayers)
});

const isTestHarness = (targetPath) =>
  TEST_HARNESS_PATH.every((segment, index) => targetPath[index] === segment);

const relativeImportsRule = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: { allowTestHarness: { type: 'boolean' } },
        additionalProperties: false
      }
    ]
  },
  create(context) {
    const { allowTestHarness = false } = context.options[0] ?? {};
    const importerPath = relative(ROOT_DIR, context.filename).split(sep);
    if (importerPath[0] !== 'layers') return {};

    const higherLayers = LAYERS_LOWEST_FIRST.slice(
      LAYERS_LOWEST_FIRST.indexOf(importerPath[1]) + 1
    );

    const check = (source) => {
      if (typeof source?.value !== 'string' || !source.value.startsWith('.'))
        return;

      const targetPath = relative(
        ROOT_DIR,
        resolve(dirname(context.filename), source.value)
      ).split(sep);

      if (targetPath[0] !== 'layers' || targetPath.length < 3) {
        if (!(allowTestHarness && isTestHarness(targetPath)))
          context.report({ node: source, message: ROOT_IMPORT_MESSAGE });
        return;
      }

      if (higherLayers.includes(targetPath[1]))
        context.report({
          node: source,
          message: higherLayersMessage(higherLayers)
        });
    };

    const aliasPatterns = [
      rootAliasesPattern({ allowTestHarness }),
      ...(higherLayers.length ? [higherLayersPattern(higherLayers)] : [])
    ];

    const checkDynamicAlias = (source) => {
      if (typeof source?.value !== 'string') return;

      const pattern = aliasPatterns.find(({ regex }) =>
        new RegExp(regex).test(source.value)
      );
      if (pattern) context.report({ node: source, message: pattern.message });
    };

    return {
      ImportDeclaration: (node) => check(node.source),
      ImportExpression: (node) => {
        check(node.source);
        checkDynamicAlias(node.source);
      },
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source)
    };
  }
};

const boundaryRules = ({ higherLayers, allowTestHarness }) => ({
  'halo-layers/relative-imports': ['error', { allowTestHarness }],
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        rootAliasesPattern({ allowTestHarness }),
        ...(higherLayers.length ? [higherLayersPattern(higherLayers)] : [])
      ]
    }
  ]
});

export const layerBoundaries = [
  {
    name: 'halo/layer-boundaries/plugin',
    plugins: {
      'halo-layers': { rules: { 'relative-imports': relativeImportsRule } }
    }
  },
  ...LAYERS_LOWEST_FIRST.flatMap((layer, index) => {
    const higherLayers = LAYERS_LOWEST_FIRST.slice(index + 1);

    return [
      {
        name: `halo/layer-boundaries/${layer}`,
        files: [`layers/${layer}/**`],
        rules: boundaryRules({ higherLayers, allowTestHarness: false })
      },
      {
        name: `halo/layer-boundaries/${layer}/tests`,
        files: [`layers/${layer}/**/*.test.ts`],
        rules: boundaryRules({ higherLayers, allowTestHarness: true })
      }
    ];
  })
];
