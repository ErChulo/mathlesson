#!/usr/bin/env node
// `npm run bundle:report` (gate G6): measures every T1 JS chunk and the T2 file, prints them, and
// exits 1 if any limit in perf-budget.json is passed. Rules: tools/analysis/bundle-budget.mjs.
// Docs: docs/testing/perf-budget.md.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { checkBudget, checkBudgetLog, classifyChunk, initialChunks } from './bundle-budget.mjs';

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const paths = {
  budget: join(root, 'perf-budget.json'),
  chunks: join(root, 'dist/.vite/chunks.json'),
  offline: join(root, 'dist-offline/index.html'),
};

function fail(lines) {
  console.error('Bundle budget report failed:');
  for (const line of lines) console.error(`- ${line}`);
  process.exit(1);
}

const missing = Object.entries(paths).filter(([, path]) => !existsSync(path));
if (missing.length) fail(missing.map(([, path]) => `Missing ${path.slice(root.length + 1)}. Run npm run build first.`));

const sizes = (buffer) => ({ bytes: buffer.byteLength, gzipBytes: gzipSync(buffer, { level: 9 }).byteLength });
const budget = JSON.parse(readFileSync(paths.budget, 'utf8'));
const chunks = JSON.parse(readFileSync(paths.chunks, 'utf8')).map((chunk) => ({
  ...chunk,
  ...sizes(readFileSync(join(root, 'dist', chunk.file))),
}));
const offline = sizes(readFileSync(paths.offline));

const kib = (bytes) => (bytes / 1024).toFixed(1).padStart(8);
const initial = new Set(initialChunks(chunks).map((chunk) => chunk.file));
console.log('T1 JS chunks (KiB):      min     gzip  budget       load');
for (const chunk of [...chunks].sort((a, b) => b.bytes - a.bytes)) {
  const load = initial.has(chunk.file) ? 'initial' : 'lazy';
  console.log(`  ${kib(chunk.bytes)} ${kib(chunk.gzipBytes)}  ${classifyChunk(chunk).padEnd(12)} ${load.padEnd(8)} ${chunk.file}`);
}
const sum = (list, key) => list.reduce((total, chunk) => total + chunk[key], 0);
const initialList = chunks.filter((chunk) => initial.has(chunk.file));
console.log(`T1 initial load JS:  ${kib(sum(initialList, 'bytes'))} min ${kib(sum(initialList, 'gzipBytes'))} gzip (${initialList.length} chunks)`);
console.log(`T1 all JS:           ${kib(sum(chunks, 'bytes'))} min ${kib(sum(chunks, 'gzipBytes'))} gzip (${chunks.length} chunks)`);
console.log(`T2 offline file:     ${kib(offline.bytes)} min ${kib(offline.gzipBytes)} gzip (${offline.bytes} bytes)`);
console.log(`bundle-sizes ${JSON.stringify({ chunks: chunks.map(({ file, name, bytes, gzipBytes }) => ({ file, name, category: classifyChunk({ ...chunks.find((c) => c.file === file) }), bytes, gzipBytes })), initialGzipBytes: sum(initialList, 'gzipBytes'), offline })}`);

const failures = [...checkBudgetLog(budget), ...checkBudget({ chunks, offline, budget })];
if (failures.length) fail(failures);
console.log('Bundle budget report passed (perf-budget.json).');
