import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function assertJson(relativePath, { allowComments = false } = {}) {
  const full = join(root, relativePath);
  let raw = readFileSync(full, 'utf8');

  if (allowComments) {
    raw = raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
  }

  JSON.parse(raw);
  console.log(`[ok] ${relativePath}`);
}

assertJson('package.json');
assertJson('tsconfig/base.json', { allowComments: true });

const baseUrl = pathToFileURL(join(root, 'eslint/base.mjs')).href;
const mod = await import(baseUrl);

if (typeof mod.createEagleJsEslintConfig !== 'function') {
  throw new Error('createEagleJsEslintConfig export missing');
}

const sample = mod.createEagleJsEslintConfig();
if (!Array.isArray(sample) || sample.length === 0) {
  throw new Error('createEagleJsEslintConfig must return a non-empty config array');
}

console.log('[ok] eslint/base.mjs');
console.log('check passed');
