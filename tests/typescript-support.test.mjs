import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compare, parseWindow, supportsTypescript7, toTripleLenient } from '../scripts/lib/peer-window.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** @param {string} relativePath */
function readJson(relativePath) {
  return JSON.parse(readFileSync(join(root, relativePath), 'utf8'));
}

const pkg = readJson('package.json');
const tseslint = readJson('node_modules/typescript-eslint/package.json');
const installedTypescript = readJson('node_modules/typescript/package.json').version;

const upstreamRange = tseslint.peerDependencies?.typescript;
const ourRange = pkg.peerDependencies?.typescript;

const WINDOW_ACTION = 'move peerDependencies.typescript, README.md, AGENTS.md and the CHANGELOG in one change, '
  + 'then verify `npm run lint` + `tsc` in one consumer';

test('the shipped typescript-eslint advertises a readable TypeScript peer range', () => {
  assert.equal(
    typeof upstreamRange,
    'string',
    `typescript-eslint ${tseslint.version} declares no typescript peer — re-read the upstream wiring`,
  );
  assert.doesNotThrow(() => parseWindow(upstreamRange));
});

// The alarm: green while TypeScript 7 is outside the toolchain's window, red the day support lands.
test('TypeScript 7 support has not landed in the shipped typescript-eslint', () => {
  const nativePeers = Object.keys(tseslint.peerDependencies ?? {}).filter((name) => name.startsWith('@typescript/'));

  assert.deepEqual(
    nativePeers,
    [],
    `typescript-eslint ${tseslint.version} now declares ${nativePeers.join(', ')}: the TypeScript 7 path exists — re-read `
    + 'the upstream wiring before widening this package\'s peer window',
  );

  assert.equal(
    supportsTypescript7(parseWindow(upstreamRange)),
    false,
    `typescript-eslint ${tseslint.version} supports TypeScript 7 (typescript peer ${upstreamRange}). Action: `
    + WINDOW_ACTION,
  );
});

test('the declared typescript peer window is the window typescript-eslint supports', () => {
  const upstream = parseWindow(upstreamRange);
  const ours = parseWindow(ourRange);

  assert.ok(
    compare(ours.floor, upstream.floor) >= 0,
    `peer floor ${ourRange} sits below what typescript-eslint ${tseslint.version} supports (${upstreamRange})`,
  );
  assert.deepEqual(
    ours.ceiling,
    upstream.ceiling,
    `typescript-eslint ${tseslint.version} advertises ${upstreamRange} but this package declares ${ourRange}. Action: `
    + WINDOW_ACTION,
  );
});

test('the installed typescript dev copy resolves inside the declared peer window', () => {
  const ours = parseWindow(ourRange);
  const installed = toTripleLenient(installedTypescript);

  assert.ok(
    compare(ours.floor, installed) <= 0,
    `installed typescript ${installedTypescript} is below the peer floor of ${ourRange}`,
  );
  assert.ok(
    ours.ceiling === null || compare(installed, ours.ceiling) < 0,
    `installed typescript ${installedTypescript} is at or above the peer ceiling of ${ourRange}`,
  );
  assert.ok(
    pkg.devDependencies?.typescript,
    'the non-optional typescript peer needs a devDependencies copy to resolve inside this repository',
  );
});

test('report the current TypeScript 7 verdict', (t) => {
  const verdict = supportsTypescript7(parseWindow(upstreamRange)) ? 'OPEN' : 'CLOSED';

  t.diagnostic(`typescript-eslint ${tseslint.version} → typescript peer ${upstreamRange}`);
  t.diagnostic(`this package → typescript peer ${ourRange} (installed dev copy ${installedTypescript})`);
  t.diagnostic(`TypeScript 7: ${verdict}`);
});
