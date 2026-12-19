// Piece 6: printing. Each built-in lesson is printed to PDF from both apps. Compared: which section starts each page
// group (every section on its own page) and which words appear in the printed text on one side only.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from '../lib.mjs';

const folder = mkdtempSync(join(tmpdir(), 'parity-print-'));
const words = (text) => new Set((text.toLowerCase().match(/[a-zà-ÿ]{4,}/g) ?? []));

async function printLesson(browser, name, key) {
  const page = await open(browser, name, { width: 1280, height: 900 });
  await page.addInitScript(() => { window.print = () => {}; });
  await page.selectOption('#lesson-select', key);
  await page.waitForTimeout(800);
  if (name === 'legacy') await page.evaluate(() => document.getElementById('print-btn').click());
  else {
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await page.getByRole('button', { name: 'Print and Exports' }).click();
    await page.getByRole('button', { name: 'Prepare print view' }).click();
  }
  await page.waitForTimeout(6000);
  await page.emulateMedia({ media: 'print' });
  const file = join(folder, `${name}-${key}.pdf`);
  writeFileSync(file, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  await page.context().close();
  const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [file]).toString())[1]);
  const perPage = Array.from({ length: pages }, (_, i) => execFileSync('pdftotext', ['-f', String(i + 1), '-l', String(i + 1), '-layout', file, '-']).toString());
  // A section starts a page when its first line is followed by "· §N of M".
  const starts = perPage.flatMap((text, i) => (/·\s*§\d+ of \d+/.test(text.split('\n').filter((l) => l.trim()).slice(0, 3).join(' ')) ? [i + 1] : []));
  return { pages, starts: starts.length, text: perPage.join('\n') };
}

export default async function print(browser) {
  const out = { legacy: {}, react: {} };
  const probe = await open(browser, 'legacy');
  const keys = await probe.evaluate(() => [...document.querySelectorAll('#lesson-select option')].map((o) => o.value));
  await probe.context().close();
  for (const name of ['legacy', 'react']) for (const key of keys) out[name][key] = await printLesson(browser, name, key);
  return out;
}

export const compare = (a, b) => {
  const problems = [];
  if (a.starts !== b.starts) problems.push(`sections that start a page: ${a.starts} vs ${b.starts}`);
  const x = words(a.text), y = words(b.text);
  // The old print shows its own notes box and chart titles differ; these are not lesson words.
  const ignore = new Set(['write', 'notes', 'here', 'plain', 'text', 'latex', 'preserved', 'start', 'typing', 'save', 'automatically', 'mark', 'done', 'check', 'play', 'stop', 'stats', 'your']);
  const onlyOld = [...x].filter((w) => !y.has(w) && !ignore.has(w));
  const onlyNew = [...y].filter((w) => !x.has(w) && !ignore.has(w));
  if (onlyOld.length) problems.push(`only in the old print: ${onlyOld.slice(0, 12).join(', ')}${onlyOld.length > 12 ? ` (+${onlyOld.length - 12})` : ''}`);
  if (onlyNew.length) problems.push(`only in the new print: ${onlyNew.slice(0, 12).join(', ')}${onlyNew.length > 12 ? ` (+${onlyNew.length - 12})` : ''}`);
  problems.push(`note: ${a.pages} pages vs ${b.pages}`);
  return problems.length > 1 ? { kindDiffs: problems, textDiff: false } : { kindDiffs: problems, textDiff: false, noteOnly: true };
};
