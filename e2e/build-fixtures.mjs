#!/usr/bin/env node
// Builds the e2e payload fixture (e2e/fixtures/payloads/) with the real vite.config.ts,
// once per delivery target, so it runs under the same CSP as the app:
//   e2e/.build/fixture-web/      served by `vite preview` (port 4174)
//   e2e/.build/fixture-offline/  opened from file://
// The fixture is never part of dist/ or dist-offline/.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

for (const [mode, dir] of [['production', 'fixture-web'], ['offline', 'fixture-offline']]) {
  await build({
    configFile: join(root, 'vite.config.ts'),
    mode,
    root: join(root, 'e2e/fixtures/payloads'),
    logLevel: 'warn',
    build: { outDir: join(root, 'e2e/.build', dir), emptyOutDir: true, manifest: false },
  });
}
console.log('e2e fixtures built in e2e/.build/');
