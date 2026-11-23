# EagleJS Code Quality

Shared TypeScript **compiler defaults** and **ESLint** flat config for Eagle JS libraries. This package installs the ESLint toolchain (`eslint`, `typescript-eslint`, plugins). You still pin **`typescript`** in your own project.

Strict typing and lint rules live here. Your app or library only adds emit settings and source globs.

## Install

```bash
npm install --save-dev @demirkartal/eaglejs-code-quality typescript
```

Do **not** add `eslint`, `typescript-eslint`, `@eslint/js`, `@stylistic/eslint-plugin`, `eslint-plugin-tsdoc`, or `globals` yourself — they come with this package. An `eslint` bin is provided so `npx eslint` and `npm run lint` resolve through the dependency.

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
  // files, ignores, ecmaVersion, maxLenCode, extraConfigs — optional
});
```

Project-specific rules go in `extraConfigs`.

## Scripts

```bash
npm run check       # package self-validate
npm run test        # no-op placeholder
npm run check:all   # check + test
```

## License

MIT — see [LICENSE](LICENSE).
