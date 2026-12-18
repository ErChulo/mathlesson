// Drives v4.9.22 and the React app through the same steps and prints where they differ.
// A manual tool, run from the repository root:  node tools/parity/compare-apps.mjs <piece> [--json out.json]
//   pieces are the files in tools/parity/pieces/ (lessons, ...)
// It needs the internet (the old file loads its libraries from a CDN) and a built offline app (npm run build:offline).
// The old file is only read; nothing in legacy/ is changed.
import { createRequire } from 'node:module';
import { existsSync, writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('@playwright/test');

const piece = process.argv[2];
const file = `${process.cwd()}/tools/parity/pieces/${piece}.mjs`;
if (!piece || !existsSync(file)) {
  console.error('Usage: node tools/parity/compare-apps.mjs <piece> [--json file]  (see tools/parity/pieces/)');
  process.exit(2);
}
const module = await import(file);
const browser = await chromium.launch();
const result = await module.default(browser);
await browser.close();

const rows = [];
const ids = new Set([...Object.keys(result.legacy), ...Object.keys(result.react)]);
for (const id of ids) {
  const a = result.legacy[id], b = result.react[id];
  if (a === undefined || b === undefined) rows.push({ id, problem: a === undefined ? 'only in React' : 'only in v4.9.22' });
  else {
    const found = module.compare(a, b);
    if (found) rows.push({ id, ...found });
  }
}
const report = { checked: ids.size, differing: rows };
const out = process.argv.indexOf('--json');
if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify({ result, report }, null, 1));
console.log(`${piece}: ${report.checked} compared, ${rows.length} differ`);
for (const row of rows) console.log(`- ${row.id}: ${row.problem ?? [...(row.kindDiffs ?? []), row.textDiff ? 'text differs' : ''].filter(Boolean).join('; ')}`);
