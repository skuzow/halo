import withNuxt from './.nuxt/eslint.config.mjs';

import eslintConfigPrettier from 'eslint-config-prettier/flat';

import { layerBoundaries } from './eslint/layer-boundaries.mjs';

export default withNuxt(eslintConfigPrettier, ...layerBoundaries);
