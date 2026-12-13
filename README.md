# EagleJS Code Quality

Shared TypeScript **compiler defaults** and **ESLint** flat config for Eagle JS libraries. This package installs the ESLint toolchain (`eslint`, `typescript-eslint`, plugins). You still pin **`typescript`** in your own project.

Strict typing and lint rules live here. Your app or library only adds emit settings and source globs.

## Install

```bash
npm install --save-dev @demirkartal/eaglejs-code-quality typescript
```

Do **not** add `eslint`, `typescript-eslint`, `@eslint/js`, `@stylistic/eslint-plugin`, `eslint-plugin-tsdoc`, or `globals` yourself — they come with this package. An `eslint` bin is provided so `npx eslint` and `npm run lint` resolve through the dependency.

### `dependencies` vs `devDependencies`

The ESLint stack is listed in **`dependencies`**, never `devDependencies`. npm does not install a package's
`devDependencies` for its consumers, so anything the shipped `eslint/base.mjs` imports at load time must be a
real dependency; `devDependencies` is reserved for tooling that never ships in the tarball.

`typescript` stays a `peerDependencies` entry (`>=6.0.0 <6.1.0`, the window `typescript-eslint` itself
supports) because the compiler belongs to the consumer — it owns `tsconfig.json` and the `tsc` call. You still
install this package with `--save-dev`, since the whole stack is build-time only.

Engine floor is Node 26 (`>=26.0.0`): eslint 10 needs `^20.19.0 || ^22.13.0 || >=24`, and the Eagle JS packages
do not run below 26.

Composer counterpart: this is `require`, not `require-dev`.

## TypeScript

Extend the shared base, then set only build output and includes:

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "extends": "@demirkartal/eaglejs-code-quality/tsconfig/base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true
  },
  "include": ["src/**/*.mts"],
  "exclude": ["node_modules", "dist"]
}
```

Keep a single `tsconfig.json`. Do not add a separate local base file for shared strictness.

## ESLint

Type-aware lint uses your `./tsconfig.json` by default. Pass `tsconfig` only when you need a different project file.

```js
// eslint.config.mjs
import { createEagleJsEslintConfig } from '@demirkartal/eaglejs-code-quality/eslint/base';

export default createEagleJsEslintConfig({
  // tsconfig, projectService, environments, files, ignores, ecmaVersion, includeGlobalThis, maxLenCode, extraConfigs — optional
});
```

Project-specific rules go in `extraConfigs`.

### What the factory already covers

- **Rule split:** `typescript-eslint` `strict` + `stylistic` (type-free) apply to every TS file; the
  type-checked subset (`strict-type-checked-only` + `stylistic-type-checked-only`) plus `tsdoc/syntax` apply
  only to `files`. Narrowing `files` never silences the type-free rules.
- **Ignored by default** (merged with your `ignores`): `**/node_modules/**`, `**/docs/**`, `**/*.min.js`,
  `**/*.min.mjs`, `**/*.d.ts`, `**/*.d.mts` — declaration emit needs no consumer override.
- `ecmaVersion` defaults to `2020`, matching `tsconfig/base.json` `target`.
- **Typed-lint mode:** `project` (`./tsconfig.json`, one project) is the default. `projectService: true`
  switches to TypeScript's project service — typescript-eslint's recommended mode, which resolves a tsconfig per
  linted file and only opens projects that contain linted files. Measured 2026-11-24 on a single-tsconfig
  package: 19.4 s vs 19.1 s (no gain), so it stays opt-in for repos with several tsconfigs.
- **Globals:** `environments` picks the `globals` collections (`['browser']` by default). `['node']`,
  `['browser', 'worker']` or `[]` (ECMAScript built-ins only) replace it; an unknown name throws.
- Rule blocks are selected from `typescript-eslint` by config **name**, never by array index; a missing or
  empty block throws instead of linting with zero rules.

## Scripts

```bash
npm run check       # package self-validate
npm run test        # no-op placeholder
npm run check:all   # check + test
```

## License

MIT — see [LICENSE](LICENSE).
