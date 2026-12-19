/**
 * Creates or updates the GitHub release for a version this package already published.
 *
 * A staged publish exits 0 while the registry still does not serve the version, so a release is created only when
 * `registry.npmjs.org` answers the exact version — the tag is never moved to make a release fit.
 *
 * Usage:
 *   node scripts/finalize-release.mjs                  # tag = v<package.json version>
 *   node scripts/finalize-release.mjs --tag v1.0.1
 *   node scripts/finalize-release.mjs --tag v1.0.1 --dry-run
 *   node scripts/finalize-release.mjs --tag v1.0.1 --force   # skip the registry check (never in CI)
 *
 * Token: `GH_TOKEN` / `GITHUB_TOKEN` first (CI), then the credential git already uses to push (local).
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const api = 'https://api.github.com';
const registry = 'https://registry.npmjs.org';

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => {
  const index = argv.indexOf(name);

  return index === -1 ? undefined : argv[index + 1];
};

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const tag = value('--tag') ?? `v${pkg.version}`;
const version = tag.replace(/^v/u, '');
const dryRun = flag('--dry-run');
const force = flag('--force');

if (!/^v\d+\.\d+\.\d+$/u.test(tag)) {
  throw new Error(`tag "${tag}" is not vX.Y.Z`);
}

const repoField = pkg.repository?.url ?? '';
const repoMatch = /github\.com[:/](?<owner>[^/]+)\/(?<repo>[^/]+?)(?:\.git)?$/u.exec(repoField);
if (repoMatch?.groups === undefined) {
  throw new Error(`cannot read owner/repo from repository.url "${repoField}"`);
}

const repo = `${repoMatch.groups.owner}/${repoMatch.groups.repo}`;

/**
 * @returns {string}
 */
function githubToken() {
  const fromEnvironment = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
  if (fromEnvironment) {
    return fromEnvironment;
  }

  // Local convenience: the credential that already pushes this repository.
  const filled = spawnSync('git', ['credential', 'fill'], {
    input: 'protocol=https\nhost=github.com\n\n',
    encoding: 'utf8',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  const token = /password=(.+)/u.exec(filled.stdout ?? '')?.[1]?.trim();
  if (token === undefined) {
    throw new Error('no GitHub token: set GH_TOKEN/GITHUB_TOKEN or configure a git credential for github.com');
  }

  return token;
}

/**
 * Reads a repository file for the release being finalized. The working tree is used only when it is that release;
 * an older tag is read from raw.githubusercontent.com, so finalizing v1.0.1 later still sees v1.0.1's own files.
 *
 * @param {string} path
 * @returns {Promise<string>}
 */
async function textAtTag(path) {
  if (pkg.version === version) {
    return readFileSync(join(root, path), 'utf8');
  }

  const url = `https://raw.githubusercontent.com/${repo}/${tag}/${path}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`cannot read ${path} at ${tag} (HTTP ${response.status})`);
  }

  return response.text();
}

/**
 * @returns {Promise<{ body: string, previous: string | undefined }>}
 */
async function releaseNotes() {
  const changelog = await textAtTag('CHANGELOG.md');
  const headings = [...changelog.matchAll(/^## \[(?<version>\d+\.\d+\.\d+)\][^\n]*$/gmu)];
  const position = headings.findIndex((heading) => heading.groups?.version === version);

  const fallback = `**Full Changelog**: https://github.com/${repo}/compare/v1.0.0...${tag}`;
  if (position === -1) {
    console.log(`[warn] CHANGELOG.md has no [${version}] section — release body stays a compare link`);
    return { body: fallback, previous: undefined };
  }

  const start = headings[position].index;
  const end = headings[position + 1]?.index ?? changelog.length;
  const section = changelog
    .slice(start, end)
    .trim()
    .split('\n')
    .slice(1) // drop the `## [x.y.z] - date` heading, the release page shows the tag
    .join('\n')
    .trim();
  const previous = headings[position + 1]?.groups?.version;

  return {
    body: previous === undefined
      ? `${section}\n\n${fallback}`
      : `${section}\n\n**Full Changelog**: https://github.com/${repo}/compare/v${previous}...${tag}`,
    previous,
  };
}

// A tag can point at a commit whose package.json says something else; announce nothing in that case.
const tagged = JSON.parse(await textAtTag('package.json'));
if (tagged.version !== version) {
  console.error(`[stop] ${tag} points at package.json ${tagged.version}, not ${version}. Nothing was written.`);
  process.exit(1);
}

const served = await fetch(`${registry}/${pkg.name}/${version}`, { method: 'GET' });
if (!served.ok && !force) {
  console.error(`[stop] ${pkg.name}@${version} is not served by the registry (HTTP ${served.status}).`);
  console.error('       A staged publish needs approval first: `npm stage list <name>` then `npm stage approve <id>`.');
  console.error('       Nothing was written. Re-run this script once the registry answers the version.');
  process.exit(1);
}

console.log(`${pkg.name}@${version}: ${served.ok ? 'served by the registry' : `HTTP ${served.status} (--force)`}`);

const { body } = await releaseNotes();
const headers = {
  accept: 'application/vnd.github+json',
  authorization: `token ${githubToken()}`,
  'user-agent': 'eaglejs-code-quality-finalize',
  'content-type': 'application/json',
};

const existing = await fetch(`${api}/repos/${repo}/releases/tags/${tag}`, { headers });
const payload = JSON.stringify({ tag_name: tag, name: tag, body, draft: false, prerelease: false });

if (dryRun) {
  console.log(`[dry-run] release ${existing.ok ? 'would be updated' : 'would be created'} for ${tag}`);
  console.log(body);
  process.exit(0);
}

const response = existing.ok
  ? await fetch(`${api}/repos/${repo}/releases/${(await existing.json()).id}`, { method: 'PATCH', headers, body: JSON.stringify({ body }) })
  : await fetch(`${api}/repos/${repo}/releases`, { method: 'POST', headers, body });

console.log(`release ${existing.ok ? 'updated' : 'created'}: HTTP ${response.status}`);

if (!response.ok) {
  const failure = await response.json();
  console.error('message:', failure.message);
  process.exit(1);
}

console.log((await response.json()).html_url);
