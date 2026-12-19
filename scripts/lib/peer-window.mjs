/**
 * Reads the `typescript` peer window a toolchain package advertises (`>=4.8.4 <6.1.0` shape) and answers
 * whether TypeScript 7 fits inside it. Shared by `tests/typescript-support.test.mjs` (offline alarm) and
 * `scripts/typescript-status.mjs` (registry probe) so the verdict cannot drift between the two.
 */

/**
 * @param {string} range
 * @returns {{ floor: number[], ceiling: number[] | null }}
 */
export function parseWindow(range) {
  /** @type {number[] | null} */
  let floor = null;
  /** @type {number[] | null} */
  let ceiling = null;

  for (const token of range.trim().split(/\s+/u)) {
    if (token.startsWith('>=')) {
      floor = toTriple(token.slice(2), range);
    } else if (token.startsWith('<')) {
      ceiling = toTriple(token.slice(1), range);
    } else {
      // A range this module cannot read must fail loudly: a guessed verdict is worse than no verdict.
      throw new Error(`unreadable peer range "${range}" (token "${token}")`);
    }
  }

  if (floor === null) {
    throw new Error(`peer range "${range}" has no lower bound`);
  }

  return { floor, ceiling };
}

/**
 * @param {string} version
 * @param {string} range
 * @returns {number[]}
 */
function toTriple(version, range) {
  const parts = version.split('.').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) {
    throw new Error(`bound "${version}" of peer range "${range}" is not x.y.z`);
  }

  return parts;
}

/**
 * Version of `version` reduced to `x.y.z` (a prerelease tag such as `7.0.0-dev.1` keeps its numeric part).
 *
 * @param {string} version
 * @returns {number[]}
 */
export function toTripleLenient(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)/u.exec(version);
  if (match === null) {
    throw new Error(`version "${version}" does not start with x.y.z`);
  }

  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
export function compare(a, b) {
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) {
      return a[index] - b[index];
    }
  }

  return 0;
}

/**
 * TypeScript 7 is supported once the window reaches past `7.0.0`: `<7.1.0` or `<8.0.0` yes, `<7.0.0` no,
 * no ceiling at all yes.
 *
 * @param {{ floor: number[], ceiling: number[] | null }} window
 * @returns {boolean}
 */
export function supportsTypescript7({ ceiling }) {
  return ceiling === null || ceiling[0] > 7 || (ceiling[0] === 7 && ceiling[1] > 0);
}
