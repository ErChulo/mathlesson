// Piece 2b: the practice exercises inside the lessons. Each one gets: empty, wrong, wrong again, then right.
// Compares the message after every try, whether the hint shows, and whether the exercise locks after a right answer.
import { open } from '../lib.mjs';


async function sections(page, name) {
  return page.evaluate((legacy) => {
    const items = legacy ? [...document.querySelectorAll('#section-nav .nav-item')] : [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText));
    return items.length;
  }, name === 'legacy');
}

async function goTo(page, name, index) {
  if (name === 'legacy') await page.evaluate((i) => document.querySelectorAll('#section-nav .nav-item')[i].click(), index);
  else await page.evaluate((i) => [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText))[i].click(), index);
  await page.waitForTimeout(1500);
}

const state = () => {
  const flat = (t) => (t ?? '').replace(/[✓✗]/g, '').replace(/\s+/g, ' ').trim();
  return [...[...(document.querySelector('.panel.active') ?? document.querySelector('#content')).querySelectorAll('.exercise-widget')]].map((w) => {
    const result = w.querySelector('.exercise-result');
    const hint = w.querySelector('.exercise-hint');
    const button = w.querySelector('.exercise-check-btn, button');
    const field = w.querySelector('math-field, input, textarea');
    return {
      result: flat(result?.innerText),
      resultKind: /ok|correct/i.test(result?.className ?? '') ? 'ok' : /bad|wrong/i.test(result?.className ?? '') ? 'bad' : '',
      hintShown: !!hint && hint.checkVisibility?.() && flat(hint.innerText).length > 0,
      locked: !!button?.disabled,
      readOnly: !!(field?.readOnly || field?.hasAttribute?.('read-only') || field?.disabled),
    };
  });
};

export default async function exercises(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    const page = await open(browser, name);
    const keys = await page.evaluate(() => [...document.querySelectorAll('#lesson-select option')].map((o) => o.value));
    for (const key of keys) {
      await page.selectOption('#lesson-select', key);
      await page.waitForTimeout(800);
      const count = await sections(page, name);
      for (let i = 0; i < count; i++) {
        await goTo(page, name, i);
        const found = await page.evaluate(() => [...(document.querySelector('.panel.active') ?? document.querySelector('#content')).querySelectorAll('.exercise-widget')].length);
        for (let w = 0; w < found; w++) {
          const answer = await page.evaluate((n) => [...(document.querySelector('.panel.active') ?? document.querySelector('#content')).querySelectorAll('.exercise-widget')][n].dataset.answer ?? '', w);
          const steps = {};
          const click = () => page.evaluate((n) => ([...(document.querySelector('.panel.active') ?? document.querySelector('#content')).querySelectorAll('.exercise-widget')][n].querySelector('.exercise-check-btn') ?? [...(document.querySelector('.panel.active') ?? document.querySelector('#content')).querySelectorAll('.exercise-widget')][n].querySelector('button')).click(), w);
          const type = (text) => page.evaluate(({ n, text }) => { const f = [...(document.querySelector('.panel.active') ?? document.querySelector('#content')).querySelectorAll('.exercise-widget')][n].querySelector('math-field, input, textarea'); f.setValue ? f.setValue(text) : (f.value = text); f.dispatchEvent(new Event('input', { bubbles: true })); }, { n: w, text });
          steps.start = (await page.evaluate(state))[w];
          await type(''); await click(); await page.waitForTimeout(200); steps.empty = (await page.evaluate(state))[w];
          await type('987654'); await click(); await page.waitForTimeout(200); steps.wrong1 = (await page.evaluate(state))[w];
          await type('987655'); await click(); await page.waitForTimeout(200); steps.wrong2 = (await page.evaluate(state))[w];
          await type(answer); await click(); await page.waitForTimeout(200); steps.right = (await page.evaluate(state))[w];
          out[name][`${key}#${i}/${w}`] = steps;
        }
      }
    }
    await page.context().close();
  }
  return out;
}

export const compare = (a, b) => {
  const problems = [];
  for (const step of Object.keys(a)) {
    for (const field of Object.keys(a[step])) {
      if (a[step][field] !== b[step]?.[field]) problems.push(`${step}.${field}: ${JSON.stringify(a[step][field])} vs ${JSON.stringify(b[step]?.[field])}`);
    }
  }
  return problems.length ? { kindDiffs: problems, textDiff: false } : null;
};
