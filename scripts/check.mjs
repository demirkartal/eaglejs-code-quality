import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function readJson(relativePath, { allowComments = false } = {}) {
  const full = join(root, relativePath);
  let raw = readFileSync(full, 'utf8');

  if (allowComments) {
    raw = raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
  }

  const parsed = JSON.parse(raw);
  console.log(`[ok] ${relativePath}`);
  return parsed;
}

/** @param {import('eslint').Linter.Config[]} config */
function mergeRules(config) {
  return Object.assign({}, ...config.filter((entry) => entry.rules).map((entry) => entry.rules));
}

const pkg = readJson('package.json');
readJson('tsconfig/base.json', { allowComments: true });

// Dependency model: the toolchain ships to consumers, so it must never sit in devDependencies.
const STACK = [
  '@eslint/js',
  '@stylistic/eslint-plugin',
  'eslint',
  'eslint-plugin-tsdoc',
  'globals',
  'typescript-eslint',
];
for (const dep of STACK) {
  assert.ok(pkg.dependencies?.[dep], `${dep} must be in dependencies (consumers get it transitively)`);
  assert.equal(pkg.devDependencies?.[dep], undefined, `${dep} must not be in devDependencies`);
}
assert.ok(pkg.peerDependencies?.typescript, 'typescript must stay a peer dependency');
assert.ok(pkg.engines?.node, 'engines.node must be declared');

const mod = await import(pathToFileURL(join(root, 'eslint/base.mjs')).href);
assert.equal(typeof mod.createEagleJsEslintConfig, 'function', 'createEagleJsEslintConfig export missing');
assert.equal(mod.default, mod.createEagleJsEslintConfig, 'default export must alias the factory');
console.log('[ok] eslint/base.mjs');

const config = mod.createEagleJsEslintConfig();
assert.ok(Array.isArray(config) && config.length > 0, 'createEagleJsEslintConfig must return a non-empty array');

const ignores = config.find((entry) => Array.isArray(entry.ignores))?.ignores ?? [];
for (const glob of ['**/node_modules/**', '**/docs/**', '**/*.d.ts', '**/*.d.mts']) {
  assert.ok(ignores.includes(glob), `default ignore missing: ${glob}`);
}

const rules = mergeRules(config);
assert.deepEqual(rules['@stylistic/semi'], ['error', 'always'], '@stylistic/semi must be enforced');
assert.equal(rules['@stylistic/max-len']?.[0], 'warn', '@stylistic/max-len must stay a warning');
assert.equal(rules['tsdoc/syntax'], 'warn', 'tsdoc/syntax must stay a warning');
assert.ok(rules['@typescript-eslint/no-unused-vars'], 'type-free strict rules are missing');
assert.ok(rules['@typescript-eslint/no-floating-promises'], 'type-aware strict rules are missing');
console.log('[ok] rule blocks: type-free + type-aware');

const baseGlobals = config.find((entry) => entry.languageOptions?.globals)?.languageOptions.globals ?? {};
assert.equal(baseGlobals.window, false, 'browser globals must be the default environment');
assert.equal(baseGlobals.globalThis, 'readonly', 'includeGlobalThis default must expose globalThis');

const typed = config.find((entry) => entry.languageOptions?.parserOptions?.project);
assert.equal(typed?.languageOptions.parserOptions.project, './tsconfig.json', 'type-aware project default');
assert.equal(typed?.languageOptions.parserOptions.projectService, undefined, 'project mode is the default');
assert.ok(typed?.plugins?.tsdoc, 'tsdoc plugin must be registered on the type-aware block');

const service = mod.createEagleJsEslintConfig({ projectService: true });
const serviceTyped = service.find((entry) => entry.languageOptions?.parserOptions?.projectService);
assert.equal(serviceTyped?.languageOptions.parserOptions.projectService, true, 'projectService must pass through');
assert.equal(serviceTyped?.languageOptions.parserOptions.project, undefined, 'project must be dropped with projectService');

const nodeGlobals = mod
  .createEagleJsEslintConfig({ environments: ['node'] })
  .find((entry) => entry.languageOptions?.globals)?.languageOptions.globals ?? {};
assert.equal(nodeGlobals.process, false, 'environments option must switch globals');
assert.equal(nodeGlobals.window, undefined, 'node environment must not leak browser globals');

const bareGlobals = mod
  .createEagleJsEslintConfig({ environments: [] })
  .find((entry) => entry.languageOptions?.globals)?.languageOptions.globals ?? {};
assert.equal(bareGlobals.window, undefined, 'environments: [] must keep ECMAScript built-ins only');

assert.throws(
  () => mod.createEagleJsEslintConfig({ environments: ['nope'] }),
  /unknown globals environment "nope"/u,
  'an unknown environment must throw instead of silently dropping globals',
);
console.log('[ok] options: projectService, environments');

// Narrowing `files` may only narrow the type-aware block; the type-free rules keep covering every TS file.
const narrowed = mod.createEagleJsEslintConfig({ files: ['src/**/*.mts'] });
const narrowedTyped = narrowed.find((entry) => entry.languageOptions?.parserOptions?.project);
const narrowedTypeFree = narrowed.find((entry) => entry.rules?.['@typescript-eslint/no-unused-vars']);
assert.deepEqual(narrowedTyped?.files, ['src/**/*.mts'], 'files option must scope type-aware rules');
assert.ok(narrowedTypeFree?.files?.includes('**/*.ts'), 'type-free rules must ignore the files option');
assert.equal(narrowedTypeFree.plugins, undefined, 'type-free block must not register plugins');

const noMaxLen = mod.createEagleJsEslintConfig({ maxLenCode: false });
assert.equal(mergeRules(noMaxLen)['@stylistic/max-len'], undefined, 'maxLenCode:false must drop the rule');
console.log('[ok] options: files scoping, maxLenCode');

console.log('check passed');

