// Piece 5: the slide deck and the student copy of each built-in lesson, exported from both apps, opened, and compared.
// Deck: how many slides, and for each slide its heading and what it holds. Student copy: its headings and what it holds.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open, signature } from '../lib.mjs';

const folder = mkdtempSync(join(tmpdir(), 'parity-exports-'));

const exportFiles = async (browser, name, key) => {
  const page = await open(browser, name);
  await page.selectOption('#lesson-select', key);
  await page.waitForTimeout(800);
  const saved = {};
  if (name === 'legacy') {
    await page.evaluate(() => [...document.querySelectorAll('.nav-item')].find((n) => /Lesson Editor/.test(n.innerText)).click());
    await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector('[data-ed-mode="export"]').click());
    for (const [kind, id] of [['deck', 'ed-export-reveal-active-btn'], ['student', 'ed-export-student-btn']]) {
      const download = page.waitForEvent('download', { timeout: 30000 });
      await page.evaluate((id) => document.getElementById(id).click(), id);
      saved[kind] = await (await download).createReadStream();
    }
  } else {
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await page.getByRole('button', { name: 'Print and Exports' }).click();
    for (const [kind, label] of [['student', 'Download student copy'], ['deck', 'Download slide deck']]) {
      const download = page.waitForEvent('download', { timeout: 120000 });
      await page.getByRole('button', { name: label }).click();
      saved[kind] = await (await download).createReadStream();
    }
  }
  const files = {};
  for (const [kind, stream] of Object.entries(saved)) {
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    files[kind] = Buffer.concat(chunks).toString('utf8');
  }
  await page.context().close();
  return files;
};

/** Runs in the opened deck: what the slide on screen holds. */
const slideNow = () => {
  const flat = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('script, style, .katex-mathml').forEach((n) => n.remove());
    return (copy.textContent ?? '').toLowerCase().replace(/\s+/g, '');
  };
  const slide = document.querySelector('.reveal .slides section.present:not(:has(section.present))') ?? document.querySelector('.reveal .slides section.present');
  if (!slide) return null;
  const n = (selector) => slide.querySelectorAll(selector).length;
  return {
    headings: [...slide.querySelectorAll('h1, h2, h3')].map((h) => h.textContent.replace(/\s+/g, ' ').trim().toLowerCase()),
    kinds: { katex: n('.katex'), svg: n('svg'), canvas: n('canvas'), plotly: n('.js-plotly-plot'), jsxgraph: n('.jxgbox'), table: n('table'), mathField: n('math-field'), img: n('img'), video: n('video'), callout: n('.callout') },
    text: flat(slide).length,
  };
};

const total = () => [...document.querySelectorAll('.reveal .slides section')].filter((s) => !s.querySelector('section')).length;

async function readDeck(page) {
  const count = await page.evaluate(total);
  const slides = [];
  for (let i = 0; i < count; i++) {
    await page.waitForTimeout(1800);
    slides.push(await page.evaluate(slideNow));
    await page.keyboard.press('ArrowRight');
  }
  return { count, slides };
}

async function readStudent(page) {
  const labels = await page.evaluate(() => {
    const items = [...document.querySelectorAll('#sidebar .nav-item, nav[aria-label="Lesson sections"] button')];
    return items.map((item) => item.innerText.trim().split('\n')[0]);
  });
  const sections = {};
  for (const [index, label] of labels.entries()) {
    if (!label.startsWith('§')) continue;
    await page.evaluate((index) => [...document.querySelectorAll('#sidebar .nav-item, nav[aria-label="Lesson sections"] button')][index].click(), index);
    await page.waitForTimeout(1500);
    await page.evaluate(async () => {
      for (const el of document.querySelectorAll('[data-plot], .plot, .jxgbox, .mermaid, .exercise-widget, canvas, table')) {
        el.scrollIntoView({ block: 'center' });
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    });
    await page.waitForTimeout(1200);
    sections[label] = await page.evaluate(signature);
  }
  return { sections };
}

export default async function exportsPiece(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    const probe = await open(browser, name);
    const keys = await probe.evaluate(() => [...document.querySelectorAll('#lesson-select option')].map((o) => o.value));
    await probe.context().close();
    for (const key of keys) {
      const files = await exportFiles(browser, name, key);
      for (const [kind, html] of Object.entries(files)) {
        const file = join(folder, `${name}-${key}-${kind}.html`);
        writeFileSync(file, html);
        const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
        page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));
        await page.goto(`file://${file}`, { waitUntil: 'load' });
        await page.waitForTimeout(kind === 'deck' ? 5000 : 3500);
        out[name][`${key}/${kind}`] = kind === 'deck' ? await readDeck(page) : await readStudent(page);
        await page.context().close();
      }
    }
  }
  return out;
}

const sameKinds = (a, b) => Object.keys(a).filter((k) => a[k] !== b[k]).map((k) => `${k}: ${a[k]} vs ${b[k]}`);
const flat = (text) => text.toLowerCase().replace(/\s+/g, '');
const totalKinds = (slides) => slides.reduce((sum, slide) => Object.fromEntries(Object.keys(slide.kinds).map((k) => [k, (sum[k] ?? 0) + slide.kinds[k]])), {});
const without = (text) => text.replace(/[0-9.,−-]/g, '');
export const compare = (a, b) => {
  const problems = [];
  if (a.slides) {
    // Where a deck splits differs on purpose (the new one keeps a heading with the block it introduces), so a deck is
    // judged by its headings in order and by how many of each kind of thing it holds in all.
    const heads = (deck) => deck.slides.flatMap((slide) => slide?.headings ?? []).filter((h) => !/^question \d+$/.test(h));
    if (heads(a).join('|') !== heads(b).join('|')) problems.push(`headings differ: ${heads(a).length} vs ${heads(b).length}`);
    problems.push(...sameKinds(totalKinds(a.slides.filter(Boolean)), totalKinds(b.slides.filter(Boolean))));
    if (a.count !== b.count) problems.push(`note: ${a.count} slides vs ${b.count}`);
  } else {
    const labels = Object.keys(a.sections);
    if (labels.join('|') !== Object.keys(b.sections).join('|')) problems.push(`sections ${labels.length} vs ${Object.keys(b.sections).length}`);
    for (const label of labels) {
      const x = a.sections[label], y = b.sections[label];
      if (!x || !y) { problems.push(`${label}: not read`); continue; }
      const k = sameKinds(x.kinds, y.kinds);
      if (k.length) problems.push(`${label}: ${k.join(', ')}`);
      const lx = without(x.text).length, ly = without(y.text).length;
      if (Math.abs(lx - ly) > 0.1 * Math.max(lx, ly)) problems.push(`${label}: text length ${lx} vs ${ly}`);
    }
  }
  return problems.length ? { kindDiffs: problems.slice(0, 10), textDiff: false } : null;
};
