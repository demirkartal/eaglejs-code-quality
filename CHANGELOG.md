# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **`scripts/finalize-release.mjs`** (`npm run release:finalize -- --tag vX.Y.Z`): creates or refreshes the GitHub
  release from the `CHANGELOG.md` section and **refuses while the registry does not answer the version**, so a
  staged publish can never be announced. `CHANGELOG.md` and `package.json` are read **at the tag** (the working tree
  only when it is that release), so an older release can be finalized long after `main` moved on. `--dry-run` prints
  the body, `--force` skips the registry check (never in CI). Token: `GH_TOKEN`/`GITHUB_TOKEN` first, else the git
  credential that already pushes this repository.
- **`.github/workflows/finalize-release.yml`**: `workflow_dispatch` with a `tag` input for the staged-publish case —
  approve the stage, then run it; no tag ever moves.

### Changed

- `release.yml`: the live-on-npm poll waits up to 3 minutes (15 × 12 s) instead of ~1, names the next action in its
  warning, and the release step runs `scripts/finalize-release.mjs` instead of `gh release create` — a
  tag-triggered release and a finalized one now share one body builder.

## [1.0.1] - 2026-12-19

A patch: nothing a consumer runs changed shape. The shipped rules and `tsconfig/base.json` are byte-identical to
`1.0.0`, `typescript-eslint` 8.75 → 8.76 is a newer build of the same generation that a fresh install resolves on
its own, and the `typescript` peer window — so `TypeScript 7: CLOSED` — is unchanged.

### Added

- **TypeScript 7 alarm, offline** — `tests/typescript-support.test.mjs` (`npm run test`, no longer a placeholder)
  compares the declared `typescript` peer window with the one the shipped `typescript-eslint` advertises. Green
  while the toolchain stops below 7.x; the day TypeScript 7 fits inside that window — or an `@typescript/*` peer
  appears — it fails with the action (move the peer window, `README.md`, `AGENTS.md` and this file together,
  then verify one consumer's `npm run lint` + `tsc`). It also proves the installed dev copy of `typescript`
  resolves inside this package's own window.
- **Registry verdict** — `scripts/typescript-status.mjs` (`npm run ts:status`): latest `typescript` dist-tags plus
  the latest `typescript-eslint` peer window from npm, then one `TypeScript 7: OPEN|CLOSED` line. Needs the
  network, so it stays outside `check:all`. Measured 2026-12-19: `typescript` latest 7.1.2 while
  `typescript-eslint` 8.76.0 still declares `>=4.8.4 <6.1.0` → CLOSED.
- `scripts/lib/peer-window.mjs` holds the range parsing and the TypeScript 7 verdict once, so the test and the
  probe cannot disagree.

### Changed

- **Release policy rewritten** (`AGENTS.md`): the version now answers *what a consumer gets*, not how much moved
  inside this repository. A dependency floor bump inside the same tool major is a **patch** (8.75 → 8.76 no longer
  forces a minor); a new or changed `error`-level rule, a stricter tsconfig default or a removed/renamed
  option/export is a **major**.
- `typescript-eslint` floor raised `^8.75.0` → `^8.76.0` and a full `npm update` applied (2026-12-19). Verified:
  `npm run check:all` green on eslint 10.17.0 + typescript-eslint 8.76.0 + `@stylistic` 6.1.0, and the local
  factory linted `eaglemjs/src` (55 files, 0 errors, 0 warnings) with `tsc --noEmit` clean. typescript-eslint
  8.76.0 still declares `typescript >=4.8.4 <6.1.0`, so `TypeScript 7: CLOSED` is unchanged.
- `npm audit` keeps 4 moderate `minimatch` advisories under `eslint-plugin-tsdoc` → `@typescript-eslint/utils@8.56.1`
  (pinned with `~8.56.0`, so it cannot dedupe onto 8.76.0). Build-time only, no untrusted input reaches it; the
  suggested `audit fix` would downgrade `eslint-plugin-tsdoc` to 0.4.0, so it is left alone until the plugin
  widens its own pin.

## [1.0.0] - 2026-12-13

First public release. The package was developed in the local repository without being published, so this entry
is the whole surface a consumer receives on the first `npm install`; earlier local iteration is not listed as
separate versions.

`1.0.0` starts the semver promise: `createEagleJsEslintConfig()` and its default alias, the option names, the
`tsconfig/base.json` extend target and the `eslint` bin are the public API from here on.

### Added

**Compiler defaults — `tsconfig/base.json`**

- Strict baseline: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`,
  `noUncheckedSideEffectImports`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noFallthroughCasesInSwitch`,
  `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `allowUnusedLabels: false`,
  `allowUnreachableCode: false`.
- Emit-safe module shape: `target` and `module` `es2020`, `moduleDetection: force`, `isolatedModules`,
  `erasableSyntaxOnly`, `verbatimModuleSyntax`, `esModuleInterop`, `newLine: lf`, `skipLibCheck`.
- Consumers add emit settings and `include`/`exclude` only; there is no local base file to keep in sync.

**ESLint flat config — `createEagleJsEslintConfig()`** (`./eslint/base`; the default export aliases the factory)

- `typescript-eslint` `strict` and `stylistic` rules cover every TypeScript file; the type-checked subset
  (`strict-type-checked-only`, `stylistic-type-checked-only`) and `tsdoc/syntax` cover `files` only. Narrowing
  `files` never silences the type-free rules.
- ESLint `recommended` and `@stylistic` `recommended` apply to every linted file, so a plain `.js`/`.mjs` target
  gets the same base rules instead of a TypeScript-only config.
- Options: `tsconfig` (`./tsconfig.json`), `projectService` (`false`), `environments` (`['browser']`), `files`,
  `ignores`, `ecmaVersion` (`2020`), `includeGlobalThis` (`true`), `maxLenCode` (`120`), `extraConfigs`.
- `projectService: true` switches to TypeScript's project service — opt-in, for repositories with several
  tsconfigs (measured neutral on a single-tsconfig package: 19.4 s vs 19.1 s warm).
- `environments` picks the `globals` collections (`browser`, `node`, `worker`, …; `[]` keeps ECMAScript built-ins
  only). An unknown name throws instead of dropping globals silently.
- Default ignores, merged with the consumer's own: `**/node_modules/**`, `**/docs/**`, `**/*.min.js`,
  `**/*.min.mjs`, `**/*.d.ts`, `**/*.d.mts`.
- Rule blocks are selected from `typescript-eslint` by config name; a missing or empty block throws instead of
  linting with zero rules.
- Style: `@stylistic/semi` always; `@stylistic/max-len` and `tsdoc/syntax` as warnings. A TypeScript type-alias
  `=` sits at the end of the line (`export type Id =` then `| 'a'`), and `list-style` rejects a line break
  between a trailing `,` and `)`.

**Toolchain shipped to consumers** — `dependencies`, never `devDependencies`

- `eslint ^10.17.0`, `typescript-eslint ^8.75.0`, `@stylistic/eslint-plugin ^6.1.0`, `@eslint/js ^10.0.1`,
  `globals ^17.15.0`, `eslint-plugin-tsdoc ^0.5.4`. Every declared floor equals the installed version.
- `typescript` is a peer (`>=6.0.0 <6.1.0`, the window `typescript-eslint` supports) with a `devDependencies`
  copy so the non-optional peer resolves inside this repository; `devDependencies` never reaches a consumer.
  TypeScript 7 is the native compiler port and is tracked upstream through a separate `@typescript/native`
  peer, so the `typescript` peer stays below it until `typescript-eslint` widens its own window.
- `engines.node` is `>=26.0.0`.
- `bin/eslint.mjs` exposes the `eslint` bin, so `npx eslint` and `npm run lint` resolve through this package and
  consumers never pin the stack themselves.

**Verification**

- `scripts/check.mjs` (`npm run check`): package JSON parses, the stack sits in `dependencies` and never in
  `devDependencies`, both rule blocks are non-empty, and the documented defaults hold — default ignores,
  `project: './tsconfig.json'`, `projectService` pass-through, `environments` switching and `[]`, `files`
  scoping the type-aware block only, `maxLenCode: false`.
- `.github/workflows/ci.yml` runs `npm run check:all`; `AGENTS.md` records the consumer contract and the release
  policy.
- `.github/workflows/release.yml`: pushing a `v*.*.*` tag re-runs `check:all`, refuses a tag that disagrees with
  `package.json`, publishes to npm with provenance and creates the GitHub release.
