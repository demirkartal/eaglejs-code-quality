# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- README: the `createEagleJsEslintConfig` option comment now names every option — `tsconfig` and
  `includeGlobalThis` were missing from the list.
- `package.json`: the description leads with TypeScript and states that the ESLint toolchain ships here;
  `keywords` gained `typescript` and `lint`, so npm search finds the package by language and by task, not only
  through `typescript-eslint`. The package id is unchanged — `eaglejs` names the JS side of the Eagle stack,
  the same way `eaglephp-code-quality` names the PHP side.

## [0.2.0] - 2026-11-24

### Changed

- Toolchain raised to the generation this package is verified against: `eslint ^10.17.0`,
  `typescript-eslint ^8.75.0`, `@stylistic/eslint-plugin ^6.1.0`, `@eslint/js ^10.0.1`, `globals ^17.15.0`,
  `eslint-plugin-tsdoc ^0.5.4`. Every declared floor now equals the installed version and the current npm
  `latest`.
- `@stylistic` 5 → 6 changes lint semantics: a TypeScript type-alias `=` must sit at the end of the line
  (`export type Id =` then `| 'a'`), and `list-style` rejects a line break between a trailing `,` and `)`.
  `operator-linebreak` `overrides` cannot restore the previous shape, so existing consumers must reformat.
- `peerDependencies.typescript`: `>=5.0.0` → `>=6.0.0 <6.1.0` (the window `typescript-eslint` supports).
  npm `latest` is TypeScript 7, the native compiler port: `typescript-eslint` keeps it behind a separate
  `@typescript/native` peer, so the `typescript` peer stays `<6.1.0`. Raise the two together when upstream
  moves the window; do not pin TypeScript 7 here first.
- `engines.node`: `>=20` → `>=26.0.0`.

### Added

- `typescript ^6.0.3` in `devDependencies` — present only so the non-optional peer resolves inside this
  repository; `devDependencies` never reaches a consumer.
- `AGENTS.md` (tool-neutral agent contract) and `.github/workflows/ci.yml` running `npm run check:all`.
- `projectService` option — typescript-eslint's recommended typed-lint mode (opt-in; `project` stays the default,
  measured neutral on a single-tsconfig package: 19.4 s vs 19.1 s warm).
- `environments` option — which `globals` collections the shared config enables (`['browser']` by default,
  `['node']`, `[]` for ECMAScript built-ins only). An unknown name throws instead of silently dropping globals.

### Fixed

- Rule scoping: narrowing `files` (the type-aware block) no longer silences the type-free `strict` / `stylistic`
  rules for TS files outside it — `files` now scopes only the type-checked subset.
- Rule blocks are selected from `typescript-eslint` by config **name** instead of `configs.strictTypeChecked[2]`
  / `configs.stylisticTypeChecked[2]`. An upstream array-shape change used to yield an empty rules object with no
  error; the factory now throws when a block is missing or empty.
- Default ignores hardened: `**/node_modules/**`, `**/docs/**`, `**/*.d.ts`, `**/*.d.mts` — consumers no longer
  need their own declaration-emit ignore.
- `scripts/check.mjs` now proves the dependency model (stack in `dependencies`, never `devDependencies`), the
  default-export alias, both rule blocks, the `files`/`tsconfig` defaults and `maxLenCode: false`.

## [0.1.0] - 2026-11-23

### Added

- Initial package: strict `tsconfig/base.json`, `createEagleJsEslintConfig()` ESLint flat-config factory,
  `bin/eslint.mjs` wrapper, and `scripts/check.mjs`.
