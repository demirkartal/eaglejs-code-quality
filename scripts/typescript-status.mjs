/**
 * Answers "has TypeScript 7 support arrived?" from the npm registry, so no one has to read version pages by hand.
 *
 * Not part of the gate — it needs the network. The offline alarm that runs in CI is
 * `tests/typescript-support.test.mjs`: it compares this package's peer window with the shipped toolchain and turns
 * red the moment TypeScript 7 fits inside it.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseWindow, supportsTypescript7 } from './lib/peer-window.mjs';

const REGISTRY = 'https://registry.npmjs.org';
/** Slim install document: the full packument of `typescript` is megabytes. */
const INSTALL_HEADERS = { accept: 'application/vnd.npm.install-v1+json' };

/**
 * @param {string} path
 * @param {Record<string, string>} [headers]
 * @returns {Promise<any>}
 */
async function fetchJson(path, headers = {}) {
  const url = `${REGISTRY}/${path}`;
  const response = await fetch(url, { headers });

  if (!response.ok) {
    throw new Error(`${url} answered HTTP ${response.status}`);
  }

  return response.json();
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ownPkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const [typescriptTags, latestTypescript, latestTseslint] = await Promise.all([
  fetchJson('-/package/typescript/dist-tags'),
  fetchJson('typescript/latest', INSTALL_HEADERS),
  fetchJson('typescript-eslint/latest', INSTALL_HEADERS),
]);

const upstreamRange = latestTseslint.peerDependencies?.typescript ?? '(no typescript peer)';
const ownRange = ownPkg.peerDependencies.typescript;
const nativePeers = Object.keys(latestTseslint.peerDependencies ?? {}).filter((name) => name.startsWith('@typescript/'));

const sevenTags = Object.entries(typescriptTags).filter(([, version]) => String(version).startsWith('7.'));
const open = nativePeers.length > 0 || supportsTypescript7(parseWindow(upstreamRange));

console.log(`typescript         latest ${latestTypescript.version}`);
console.log(`typescript 7.x     ${sevenTags.length === 0
  ? 'not published yet'
  : sevenTags.map(([tag, version]) => `${tag} ${version}`).join(', ')}`);
console.log(`typescript-eslint  ${latestTseslint.version} → typescript peer ${upstreamRange}`);
console.log(`this package       typescript peer ${ownRange}`);
console.log('');
console.log(open
  ? `TypeScript 7: OPEN — typescript-eslint ${latestTseslint.version} advertises it`
  : `TypeScript 7: CLOSED — typescript-eslint ${latestTseslint.version} does not advertise it yet`);

if (open) {
  console.log('Action: raise peerDependencies.typescript here (6.x → 7.x), update README.md, AGENTS.md and the '
    + 'CHANGELOG in the same change, then verify `npm run lint` + `tsc` in one consumer.');
}
