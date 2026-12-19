# AGENTS.md — eaglejs-code-quality

`@demirkartal/eaglejs-code-quality` is a **dev-only** npm package: a shared strict `tsconfig` base and an ESLint
flat-config factory for Eagle JS packages. It has no runtime code — nothing here reaches a browser or a server.

Humans: `README.md` covers installation, `extends` and `createEagleJsEslintConfig({…})`. This file is the
tool-agnostic agent contract: what is editable, what every consumer relies on, and how to verify a change.

## What this package owns

| Surface | File | Consumer contract |
| --- | --- | --- |
| Strict compiler defaults | `tsconfig/base.json` | Consumer `extends` it and adds emit/`include` only — no local base file |
| ESLint flat config | `eslint/base.mjs` → `createEagleJsEslintConfig({…})` | One factory; `project` defaults to `./tsconfig.json`; consumer-only rules go in `extraConfigs` |
| ESLint binary | `bin/eslint.mjs` | Exposes the `eslint` bin so consumers never pin the stack |
| Toolchain | `dependencies` in `package.json` | eslint 10, typescript-eslint 8, `@stylistic` 6, `@eslint/js`, `eslint-plugin-tsdoc`, `globals` — installed for the consumer transitively; major generations only here, exact floors in `package.json` |
| Package self-check | `scripts/check.mjs` | JSON parses + factory import/non-empty proof, run by `npm run check` |
| TypeScript 7 alarm | `tests/typescript-support.test.mjs` | Offline `node:test`: the declared `typescript` peer window must equal the one the shipped `typescript-eslint` advertises — red the day TypeScript 7 fits inside it, with the action in the failure message |
| Registry verdict | `scripts/typescript-status.mjs` | `npm run ts:status`: latest `typescript` tags + latest `typescript-eslint` peer window from npm, then `TypeScript 7: OPEN|CLOSED` (network, never in `check:all`) |
| Release finalizer | `scripts/finalize-release.mjs` | `npm run release:finalize -- --tag vX.Y.Z`: creates or refreshes the GitHub release from `CHANGELOG.md`, reading `package.json`/`CHANGELOG.md` **at the tag**, and **refuses while the registry does not answer the version** — the path for a staged publish |

## Dependency model — the question everyone asks

- The ESLint stack lives in **`dependencies`**, never `devDependencies`: npm does not install a dependency's
  `devDependencies`, so anything `eslint/base.mjs` imports at load time must be a real dependency.
- `typescript` is a **peer** (`>=6.0.0 <6.1.0`, the window `typescript-eslint` itself supports): the compiler
  belongs to the consumer, which owns `tsconfig.json` and the `tsc` call.
- `typescript` **7** is the native compiler port. `typescript-eslint` supports it through a separate
  `@typescript/native` peer, not through its `typescript` peer (measured 2026-12-13 on 8.75.0: its
  `typescript` peer is `>=4.8.4 <6.1.0`, which is what this package mirrors). A TypeScript 7 bump here would be
  a wiring change, never a floor edit — a package manager offering it as an "update" is not a green light.
  Nobody has to watch that by hand: `npm run test` fails with the action when TypeScript 7 fits the shipped
  toolchain's window (or when it starts declaring an `@typescript/*` peer), and `npm run ts:status` asks the npm
  registry for the verdict right now. Measured 2026-12-19: `typescript` latest 7.1.2, `typescript-eslint` 8.76.0
  still `>=4.8.4 <6.1.0` → CLOSED.
- `typescript` is repeated in **`devDependencies`** only so the non-optional peer resolves inside this
  repository. Nothing in `devDependencies` reaches a consumer.
- `engines.node` is `>=26.0.0`.
- A rule that needs a new plugin means: add the plugin to `dependencies`, add it to the README
  "do not add this yourself" list, and add it to the table above — in the same change.

## Consumer contract — never break

1. `createEagleJsEslintConfig` keeps its name and signature: `scripts/check.mjs` and every consumer import it.
2. The default export of `eslint/base.mjs` stays an alias of that factory.
3. Do not tell a consumer to install or pin `eslint`, `typescript-eslint`, `@eslint/js`,
   `@stylistic/eslint-plugin`, `eslint-plugin-tsdoc` or `globals`; they come with this package.
4. One `tsconfig.json` per consumer: `extends` this base plus emit/`include` only.
5. Consumers install from the npm dist; no local path, link or checkout wiring belongs in this package's docs.
6. Keep the default `ignores` (`**/node_modules/**`, `**/docs/**`, `**/*.min.js`, `**/*.min.mjs`,
   `**/*.d.ts`, `**/*.d.mts`) — consumers merge, never replace.
7. `files` narrows the **type-aware** block only. The type-free `strict`/`stylistic` rules must keep covering
   every TS file; `scripts/check.mjs` asserts both halves.
8. `npm run check:all` is the only verification entry point — CI runs exactly that script.

## Release policy

The version answers one question — **what does a consumer get, and can it break them?** — never "how much moved
inside this repository".

| Change | Version |
| --- | --- |
| Docs, README, `AGENTS.md`, internal `scripts/`/`tests/` | patch |
| Dependency floor bump inside the same tool major — rules and `tsconfig/base.json` byte-identical (`typescript-eslint` 8.75 → 8.76) | patch |
| A new opt-in option (default off), a new `warn`-level rule, a new default ignore | minor |
| A new or changed `error`-level rule, a stricter tsconfig default, a removed or renamed option/export | major |
| Toolchain **major** whose lint semantics change (`eslint` 10 → 11, `typescript-eslint` 8 → 9) | major |

- **Judge by the consumer, not by the dependency graph.** Moving one generation of `typescript-eslint` inside the
  same major does not by itself make a minor: the consumer's install resolves a newer build of the same tool and
  the rule promise is unchanged. The reverse holds too — a "small" rule edit that turns a passing consumer build
  red is a major, however few lines moved.
- **When in doubt, go up.** A change that can fail a consumer build is never a patch, and name the affected rule
  families in the CHANGELOG so a consumer knows what to expect after `npm install`.
- The pre-publish `0.0.x` lane was free-form; from `1.0.0` on, the table above is the promise. A published version
  is never moved — no npm unpublish, no tag that has to slide.
- The `typescript` peer floor follows `typescript-eslint`'s supported window; raise the two together, never
  silently in between. Never adopt TypeScript 7 ahead of that window: support for the native port arrives
  through the `@typescript/native` peer, not by widening this one.
- `package-lock.json` is committed: CI resolves exactly the generation that was verified.
- Publishing is two steps **only because npm stages a 2FA upload**: `npm publish` exits 0 while the registry does
  not serve the version. After approving the stage (`npm stage list <name>` → `npm stage approve <id>`), run the
  **Finalize release** workflow (or `npm run release:finalize -- --tag vX.Y.Z`) — the tag never moves. `release.yml`
  runs the same script when the registry answers inside its poll window.

## Edit boundaries

- Edit `tsconfig/base.json`, `eslint/base.mjs`, `bin/eslint.mjs`, `scripts/check.mjs`, `package.json` here.
- Do not edit `node_modules/**`; it is dependency output.
- Do not hand-edit a consumer's `eslint.config.mjs` / `tsconfig.json`, and do not copy shared rule objects into
  a consumer: a rule exists once, in this package.
- `eslint/base.mjs` and `tsconfig/base.json` are public API — every consumer picks a change up at its next
  install. Add a `CHANGELOG.md` entry under the matching Keep-a-Changelog section.
- The factory option names are public API too (`tsconfig`, `projectService`, `environments`, `files`, `ignores`,
  `ecmaVersion`, `includeGlobalThis`, `maxLenCode`, `extraConfigs`). `scripts/check.mjs` asserts the defaults:
  `project: './tsconfig.json'`, `environments: ['browser']`, `maxLenCode: 120`, and that `files` narrows the
  type-aware block only.
- No legacy shims: when a new mechanism lands, remove the old export/option in the same change — no alias keys,
  no fallback for an older config shape.
- Never index a `typescript-eslint` config array (`configs.strictTypeChecked[2]`): `{...undefined}` swallows a
  shape change silently and the rule block becomes empty. `rulesByName()` selects by config name and throws.
- Measured 2026-11-24: `@stylistic` 6 moved the TypeScript type-alias `=` to the end of the line
  (`export type Id =` then `| 'a'`), and `list-style` rejects a line break between a trailing `,` and `)`.
  `operator-linebreak` `overrides` cannot restore the old shape (proved with `Linter.verify`) — consumers
  reformat instead. Do not try to "fix" that in the shared config.

## Verify

```bash
npm run check       # package.json + tsconfig/base.json parse, factory import + non-empty config array
npm run test        # node:test: typescript peer window vs the shipped typescript-eslint (TypeScript 7 alarm)
npm run ts:status   # network: npm registry verdict for TypeScript 7 (never part of check:all)
npm run release:finalize -- --tag vX.Y.Z --dry-run   # release body preview; refuses while npm does not serve it
npm run check:all   # check + test — CI runs exactly this
npm pack --dry-run  # what the published tarball contains: bin/, eslint/, tsconfig/, README.md, LICENSE
```

A rule, tsconfig or **toolchain** change is also verified **outside** this package: run the lint script of an
already-installed consumer (flat config through this factory, a real `tsconfig.json`, the updated `eslint`
binary) before handing off. Reporting green from the self-check alone is how a shared config regression reaches
every repository at once.

## Scope

Keep this package generic. Do not add private or internal product names, local path/link wiring instructions or
repository-layout descriptions to this file, `README.md`, the configs or the tarball.

This file is **tool-neutral**: never name a specific agent product, and never reference editor/agent
configuration that lives only on a contributor's disk. Anything committed here must stay meaningful for someone
who clones the repository or installs the npm dist without any local agent tooling.
