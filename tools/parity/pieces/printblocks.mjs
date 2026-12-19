// Piece 6b: the print blocks an author can write (page break, keep together, allow split, landscape, graph page).
// One small lesson with all of them is imported into both apps and printed to PDF. Compared: how many pages, the
// page size of each page, and which text each page starts with.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from '../lib.mjs';

const folder = mkdtempSync(join(tmpdir(), 'parity-printblocks-'));
const para = (label, n) => Array.from({ length: n }, (_, i) => `<p>${label} filler line ${i + 1}: the quick brown fox jumps over the lazy dog.</p>`).join('\n');
const LESSON = {
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'Print Blocks',
  audio: { src: '', label: 'Narration' },
  sections: [
    { id: 'pb-one', label: '§1 Break', content: `<h1>Break section</h1>\n${para('Before', 5)}\n<hr class="page-break">\n<p>AFTERBREAK marker paragraph.</p>\n${para('After', 3)}` },
    { id: 'pb-two', label: '§2 Keep', content: `<h1>Keep section</h1>\n${para('Lead', 36)}\n<div class="avoid-break"><p>KEEPSTART block.</p>${para('Kept', 12)}<p>KEEPEND block.</p></div>\n<div class="allow-break"><p>SPLITSTART block.</p>${para('Split', 60)}<p>SPLITEND block.</p></div>` },
    { id: 'pb-three', label: '§3 Pages', content: `<h1>Pages section</h1>\n${para('Intro', 4)}\n<div class="print-landscape"><p>LANDSCAPEBLOCK wide content.</p></div>\n<p>AFTERLANDSCAPE paragraph.</p>\n<div class="print-graph-page print-full-width"><p>GRAPHPAGEBLOCK content.</p></div>\n<p>AFTERGRAPH paragraph.</p>` },
  ],
  quiz: [],
};

async function printIt(browser, name) {
  const page = await open(browser, name, { width: 1280, height: 900 });
  page.on('dialog', (dialog) => dialog.accept().catch(() => {}));
  await page.addInitScript(() => { window.print = () => {}; });
  const file = { name: 'print-blocks.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LESSON)) };
  if (name === 'legacy') {
    await page.setInputFiles('#quick-import-input', file);
    await page.waitForTimeout(2500);
    const key = await page.evaluate(() => [...document.querySelectorAll('#lesson-select option')].find((o) => /Print Blocks/.test(o.text)).value);
    await page.selectOption('#lesson-select', key);
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('print-btn').click());
  } else {
    await page.getByLabel('Lesson files to import').setInputFiles(file);
    await page.waitForTimeout(2500);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await page.getByRole('button', { name: 'Print and Exports' }).click();
    await page.getByRole('button', { name: 'Prepare print view' }).click();
  }
  await page.waitForTimeout(5000);
  await page.emulateMedia({ media: 'print' });
  const path = join(folder, `${name}.pdf`);
  writeFileSync(path, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  await page.context().close();
  const info = execFileSync('pdfinfo', ['-f', '1', '-l', '50', path]).toString();
  const sizes = [...info.matchAll(/Page\s+\d+ size:\s+([\d.]+) x ([\d.]+)/g)].map((m) => (Number(m[1]) > Number(m[2]) ? 'landscape' : 'portrait'));
  const pages = sizes.length;
  const marks = ['AFTERBREAK', 'KEEPSTART', 'KEEPEND', 'SPLITSTART', 'SPLITEND', 'LANDSCAPEBLOCK', 'AFTERLANDSCAPE', 'GRAPHPAGEBLOCK', 'AFTERGRAPH'];
  const where = {};
  const firstLine = [];
  for (let i = 1; i <= pages; i++) {
    const text = execFileSync('pdftotext', ['-f', String(i), '-l', String(i), '-layout', path, '-']).toString();
    firstLine.push(text.split('\n').find((l) => l.trim())?.trim().slice(0, 40) ?? '');
    for (const mark of marks) if (text.includes(mark)) where[mark] = i;
  }
  return { pages, sizes, where, firstLine };
}

export default async function printBlocks(browser) {
  return { legacy: { blocks: await printIt(browser, 'legacy') }, react: { blocks: await printIt(browser, 'react') } };
}

export const compare = (a, b) => {
  const problems = [];
  if (a.pages !== b.pages) problems.push(`pages ${a.pages} vs ${b.pages}`);
  if (a.sizes.join() !== b.sizes.join()) problems.push(`page shapes ${a.sizes.join()} vs ${b.sizes.join()}`);
  for (const mark of Object.keys({ ...a.where, ...b.where })) if (a.where[mark] !== b.where[mark]) problems.push(`${mark} on page ${a.where[mark]} vs ${b.where[mark]}`);
  problems.push(`first line of each page, old: ${a.firstLine.join(' / ')}`, `first line of each page, new: ${b.firstLine.join(' / ')}`);
  return problems.length > 2 ? { kindDiffs: problems, textDiff: false } : null;
};
