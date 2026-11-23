import eslint from '@eslint/js';
import globals from 'globals';
import stylistic from '@stylistic/eslint-plugin';
import tsdoc from 'eslint-plugin-tsdoc';
import tseslint from 'typescript-eslint';

/**
 * @typedef {object} EagleJsEslintOptions
 * @property {string} [tsconfig='./tsconfig.json'] Type-aware ESLint project (consumer build config)
 * @property {string[]} [ignores] Extra ignore globs (merged with defaults)
 * @property {string[]} [files] TypeScript files for type-checked rules
 * @property {number} [ecmaVersion=2020]
 * @property {boolean} [includeGlobalThis=true]
 * @property {number|false} [maxLenCode=120] Soft max line length; false disables
 * @property {import('eslint').Linter.Config[]} [extraConfigs] Consumer-only configs appended last
 */

const DEFAULT_IGNORES = [
  'node_modules/*',
  'docs/*',
  '**/*.min.js',
  '**/*.min.mjs',
];

/**
 * Shared ESLint flat config for Eagle JS packages.
 * TypeScript compiler stays in the consumer; ESLint stack ships with this package.
 *
 * @param {EagleJsEslintOptions} [options]
 * @returns {import('eslint').Linter.Config[]}
 */
export function createEagleJsEslintConfig(options = {}) {
  const {
    tsconfig = './tsconfig.json',
    ignores = [],
    files = ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
    ecmaVersion = 2020,
    includeGlobalThis = true,
    maxLenCode = 120,
    extraConfigs = [],
  } = options;

  /** @type {import('eslint').Linter.RulesRecord} */
  const stylisticRules = {
    '@stylistic/semi': ['error', 'always'],
  };

  if (maxLenCode !== false) {
    stylisticRules['@stylistic/max-len'] = [
      'warn',
      {
        code: maxLenCode,
        ignoreUrls: true,
      },
    ];
  }

  /** @type {import('eslint').Linter.Config[]} */
  const config = [
    eslint.configs.recommended,
    stylistic.configs.recommended,
    {
      ignores: [...DEFAULT_IGNORES, ...ignores],
    },
    {
      languageOptions: {
        ecmaVersion,
        sourceType: 'module',
        globals: {
          ...globals.browser,
          ...(includeGlobalThis ? { globalThis: 'readonly' } : {}),
        },
      },
      rules: stylisticRules,
    },
    tseslint.configs.base,
    tseslint.configs.eslintRecommended,
    {
      files,
      plugins: {
        tsdoc,
      },
      languageOptions: {
        parserOptions: {
          project: tsconfig,
        },
      },
      rules: {
        ...tseslint.configs.strictTypeChecked[2].rules,
        ...tseslint.configs.stylisticTypeChecked[2].rules,
        'tsdoc/syntax': 'warn',
      },
    },
    ...extraConfigs,
  ];

  return config;
}

export default createEagleJsEslintConfig;
