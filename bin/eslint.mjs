#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const eslintRoot = dirname(require.resolve('eslint/package.json'));
const eslintCli = join(eslintRoot, 'bin', 'eslint.js');

const child = spawn(process.execPath, [eslintCli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  windowsHide: true,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});
