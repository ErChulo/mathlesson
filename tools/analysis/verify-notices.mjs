#!/usr/bin/env node
// `npm run notices:check` (gate G7b, ADR-0014): checks the real build outputs.
// (a) every package in the chunk map has a notice, (b) every license is on the allowlist,
// (c) the T1 file and the T2 text are equal and hold what the notices step makes now.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectNotices, compareNotices, missingNotices, renderNotices } from '../build/notices.mjs';

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const paths = {
  chunks: join(root, 'dist/.vite/chunks.json'),
  t1: join(root, 'dist/THIRD-PARTY-NOTICES.txt'),
  t2: join(root, 'dist-offline/index.html'),
};

function fail(lines) {
  console.error('Third-party notices check failed:');
  for (const line of lines) console.error(`- ${line}`);
  process.exit(1);
}

const missing = Object.values(paths).filter((path) => !existsSync(path));
if (missing.length) fail(missing.map((path) => `Missing ${path.slice(root.length + 1)}. Run npm run build first.`));

const chunks = JSON.parse(readFileSync(paths.chunks, 'utf8'));
const unique = (key) => [...new Set(chunks.flatMap((chunk) => chunk[key]))].sort();
const packages = unique('packages');
const packageDirs = unique('packageDirs');
const text = readFileSync(paths.t1, 'utf8');
if (!packages.length) fail(['The chunk map lists no packages.']);

// Throws on a license outside the allowlist, a missing license text or a changed override file.
const notices = collectNotices({ root, packageDirs, overridesDir: join(root, 'tools/build/license-overrides') });

const problems = [...missingNotices({ root, packageDirs, packages, text }), ...compareNotices(text, readFileSync(paths.t2, 'utf8'))];
if (renderNotices(notices) !== text) problems.push('dist/THIRD-PARTY-NOTICES.txt does not match the chunk map and overrides.');
if (problems.length) fail(problems);

const count = (kind) => notices.filter((notice) => notice.kind === kind).length;
console.log(
  `Third-party notices check passed: ${count('package')} package versions, ${count('font')} font set, ${count('vendored')} listed for Plotly, ${Buffer.byteLength(text)} bytes.`,
);
