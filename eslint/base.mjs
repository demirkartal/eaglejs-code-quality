import eslint from '@eslint/js';
import globals from 'globals';
import stylistic from '@stylistic/eslint-plugin';
import tsdoc from 'eslint-plugin-tsdoc';
import tseslint from 'typescript-eslint';

/**
 * @typedef {object} EagleJsEslintOptions
 * @property {string} [tsconfig='./tsconfig.json'] Type-aware ESLint project (ignored when `projectService` is set)
 * @property {boolean | { defaultProject?: string, allowDefaultProject?: string[] }} [projectService=false]
 *   typescript-eslint's recommended typed-lint mode: TypeScript's project service resolves the tsconfig per linted
 *   file instead of loading one `project` up front (`project` is the legacy alternative).
 * @property {string[]} [environments=['browser']] `globals` collections to enable (`browser`, `node`, `worker`, …);
 *   `[]` keeps ECMAScript built-ins only
 * @property {string[]} [ignores] Extra ignore globs (merged with defaults)
 * @property {string[]} [files] TypeScript files for type-checked rules
 * @property {number} [ecmaVersion=2020] Matches `tsconfig/base.json` `target`
 * @property {boolean} [includeGlobalThis=true]
 * @property {number|false} [maxLenCode=120] Soft max line length; false disables
 * @property {import('eslint').Linter.Config[]} [extraConfigs] Consumer-only configs appended last
 */

const DEFAULT_IGNORES = [
  '**/node_modules/**',
  '**/docs/**',
  '**/*.min.js',
  '**/*.min.mjs',
  '**/*.d.ts',
  '**/*.d.mts',
];

const TS_FILES = ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'];

/**
 * Picks a rule block out of a `typescript-eslint` flat-config array by config name.
 * Never index the array: `strictTypeChecked[2]` silently degrades to zero rules (`{...undefined}`)
 * if the upstream array shape changes.
 *
 * @param {import('eslint').Linter.Config[] | import('eslint').Linter.Config} configs
 * @param {RegExp} name
 * @returns {import('eslint').Linter.RulesRecord}
 */
function rulesByName(configs, name) {
  const list = Array.isArray(configs) ? configs : [configs];
  const block = list.find((entry) => name.test(entry.name ?? ''));

  const rules = block?.rules ?? {};
  if (Object.keys(rules).length === 0) {
    throw new Error(`eaglejs-code-quality: typescript-eslint config "${String(name)}" is missing or empty`);
  }

  return rules;
}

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
    projectService = false,
    environments = ['browser'],
    ignores = [],
    files = TS_FILES,
    ecmaVersion = 2020,
    includeGlobalThis = true,
    maxLenCode = 120,
    extraConfigs = [],
  } = options;

  const environmentGlobals = Object.assign(
    {},
    ...environments.map((name) => {
      const collection = Object.hasOwn(globals, name) ? globals[name] : undefined;
      if (collection === undefined) {
        throw new Error(`eaglejs-code-quality: unknown globals environment "${name}"`);
      }

      return collection;
    }),
  );

  // `projectService` lets TypeScript resolve a tsconfig per linted file (only files under `files` are opened);
  // `project` is the legacy single-project mode.
  const parserOptions = projectService === false
    ? { project: tsconfig }
    : { projectService };

  // Rules that do not need type information: they apply to every TS file, not just `files`.
  const typeFreeRules = {
    ...rulesByName(tseslint.configs.strict, /typescript-eslint\/strict$/u),
    ...rulesByName(tseslint.configs.stylistic, /typescript-eslint\/stylistic$/u),
  };

  // Rules that require `parserOptions.project`: scoped to `files` only.
  const typeAwareRules = {
    ...rulesByName(tseslint.configs.strictTypeCheckedOnly, /strict-type-checked-only$/u),
    ...rulesByName(tseslint.configs.stylisticTypeCheckedOnly, /stylistic-type-checked-only$/u),
    'tsdoc/syntax': 'warn',
  };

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
          ...environmentGlobals,
          ...(includeGlobalThis ? { globalThis: 'readonly' } : {}),
        },
      },
      rules: stylisticRules,
    },
    tseslint.configs.base,
    tseslint.configs.eslintRecommended,
    {
      // Every TS file keeps the type-free rules, even when the consumer narrows `files` for type-aware lint.
      files: TS_FILES,
      rules: typeFreeRules,
    },
    {
      files,
      plugins: {
        tsdoc,
      },
      languageOptions: {
        parserOptions,
      },
      rules: typeAwareRules,
    },
    ...extraConfigs,
  ];

  return config;
}

export default createEagleJsEslintConfig;
