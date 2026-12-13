// Runs the answer checker of v4.9.22 and the current one on the same answers and prints where they
// differ. A manual tool, run from the repository root: node tools/parity/compare-grading.mjs
// It needs a network connection: the legacy file loads MathLive and the Compute Engine from a CDN,
// without a fixed version, so results can change. The legacy file is changed in memory only.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { CORPUS } from './grading-corpus.mjs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('@playwright/test');
const { build } = require('vite');
const bundled = await build({
  configFile: false,
  logLevel: 'silent',
  build: { write: false, minify: false, lib: { entry: 'src/quiz/grade.ts', formats: ['iife'], name: 'NEW' } },
});
const code = [bundled].flat()[0].output[0].code;
let html = readFileSync('legacy/mathlesson-v4.9.22/mathlesson.v4.9.22.html', 'utf8');
const marker = 'const ce = new ComputeEngine();';
html = html.replace(marker, marker + '\nwindow.__old = { gradeMath, gradeFreeResponse, mlExerciseAnswerEquivalent };');
const b = await chromium.launch(); const p = await b.newPage();
await p.route('http://legacy.test/', (r) => r.fulfill({ body: html, contentType: 'text/html; charset=utf-8' }));
await p.goto('http://legacy.test/', { waitUntil: 'load' });
await p.waitForFunction(() => window.__old, null, { timeout: 60000 });
await p.addScriptTag({ content: code + ';window.NEW = NEW;' });
const rows = await p.evaluate((corpus) => corpus.flatMap(([expected, inputs]) => inputs.map((input) => {
  const q = { answer: expected };
  const run = (f) => { try { return f(); } catch (e) { return 'error ' + e.message; } };
  return { expected, input,
    oldMath: run(() => __old.gradeMath(input, q)), newMath: run(() => NEW.gradeMath(input, q)),
    oldFree: run(() => __old.gradeFreeResponse(input, q)), newFree: run(() => NEW.gradeFree(input, q)) };
})), CORPUS);
console.log('compared', rows.length);
for (const [o, n, label] of [['oldMath', 'newMath', 'MATH'], ['oldFree', 'newFree', 'FREE']]) {
  const diff = rows.filter((r) => r[o] !== r[n]);
  console.log(`--- ${label}: ${diff.length} differ`);
  for (const r of diff) console.log(`  ${r.expected}  <=  ${r.input}   old=${r[o]} new=${r[n]}`);
}
await b.close();
