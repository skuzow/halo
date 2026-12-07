import withNuxt from './.nuxt/eslint.config.mjs';

import eslintConfigPrettier from 'eslint-config-prettier/flat';

import { comments, keepJavaScriptConfigsOffCss } from './eslint/comments.mjs';
import { layerBoundaries } from './eslint/layer-boundaries.mjs';

export default withNuxt(
  eslintConfigPrettier,
  ...layerBoundaries,
  ...comments
).onResolved(keepJavaScriptConfigsOffCss);
