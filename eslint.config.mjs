import withNuxt from './.nuxt/eslint.config.mjs';

import eslintConfigPrettier from 'eslint-config-prettier/flat';

import {
  commentConfigs,
  directiveReasonRule,
  keepJavaScriptConfigsOffCss,
  noCommentsRule
} from './eslint.comments.mjs';

export default withNuxt(
  eslintConfigPrettier,
  {
    name: 'halo/plugin',
    plugins: {
      halo: {
        rules: {
          'no-comments': noCommentsRule,
          'directive-reason': directiveReasonRule
        }
      }
    }
  },
  ...commentConfigs
).onResolved(keepJavaScriptConfigsOffCss);
