// Piece 1: the four built-in lessons, section by section, as they look once drawn.
import { open, signature } from '../lib.mjs';

export default async function lessons(browser) {
  const out = {};
  for (const name of ['legacy', 'react']) {
    const page = await open(browser, name);
    const keys = await page.evaluate(() => [...document.querySelectorAll('#lesson-select option')].map((o) => o.value));
    out[name] = {};
    for (const key of keys) {
      await page.selectOption('#lesson-select', key);
      await page.waitForTimeout(800);
      const count = await page.evaluate(() => document.querySelectorAll('#section-nav .nav-item, nav[aria-label="Lesson sections"] button').length);
      for (let i = 0; i < count; i += 1) {
        await page.evaluate((n) => {
          const items = [...document.querySelectorAll('#section-nav .nav-item, nav[aria-label="Lesson sections"] button')].filter((e) => !/table of contents/i.test(e.textContent ?? ''));
          items[n]?.click();
        }, i);
        await page.waitForTimeout(1500);
        // Both apps draw figures when they come into view, so bring each one into view first.
        await page.evaluate(async () => {
          for (const el of document.querySelectorAll('[data-plot], .plot, .jxgbox, .mermaid, .exercise-widget, .explore-widget, .figure-block, canvas, table')) {
            el.scrollIntoView({ block: 'center' });
            await new Promise((resolve) => setTimeout(resolve, 250));
          }
          window.scrollTo(0, 0);
          document.querySelector('.panel.active, #content')?.scrollTo?.(0, 0);
        });
        await page.waitForTimeout(1500);
        out[name][`${key}#${i}`] = await page.evaluate(signature);
      }
    }
    await page.context().close();
  }
  return out;
}


export const compare = (a, b) => {
  const kindDiffs = Object.keys(a.kinds).filter((k) => a.kinds[k] !== b.kinds[k]).map((k) => `${k}: ${a.kinds[k]} vs ${b.kinds[k]}`);
  // Capital letters and spaces come from each app's style sheet, not from the lesson.
  const flat = (text) => text.toLowerCase().replace(/\s+/g, '');
  const textDiff = flat(a.text) !== flat(b.text);
  return kindDiffs.length || textDiff ? { kindDiffs, textDiff, legacyText: a.text.slice(0, 4000), reactText: b.text.slice(0, 4000) } : null;
};
