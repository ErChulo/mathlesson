// Piece 7: saved data. The old app is used (a lesson, a section, a done mark, a note, quiz answers, the theme), and
// everything it saves is read back by the new app. Then broken data is put in every place and the new app is opened.
// The new app saves under its own mlr_ names and only reads the old ml_ keys (ADR-0036), so its own keys are not compared.
import { open } from '../lib.mjs';

const dump = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));

async function useLegacy(page) {
  await page.selectOption('#lesson-select', 'bayes');
  await page.waitForTimeout(800);
  const nav = (i) => page.evaluate((i) => document.querySelectorAll('#section-nav .nav-item')[i].click(), i);
  await nav(1); await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('.panel.active .mark-done-btn')?.click());
  await page.evaluate(() => { const t = document.querySelector('.panel.active textarea'); t.value = 'my note\nsecond line'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(900);
  await nav(2); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.nav-item[data-panel="quiz"]').click());
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    document.querySelector('.mc-opt[data-qi="0"][data-oi="1"]').click();
    document.querySelector('.tf-btn[data-qi="1"][data-val="true"]').click();
    const free = document.getElementById('free-4'); free.value = 'free text'; free.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.evaluate(() => [...document.querySelectorAll('#panel-quiz button')].find((b) => /Submit/.test(b.innerText)).click());
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.getElementById('theme-toggle')?.click());
  await page.waitForTimeout(300);
}

/** Opens the new app with the old app's saved data already in place, and says what it shows. */
async function readBack(browser, saved) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((data) => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, saved);
  const page = await context.newPage();
  await page.goto(`file://${process.cwd()}/dist-offline/index.html`);
  await page.waitForTimeout(3500);
  const facts = {};
  facts.theme = await page.evaluate(() => document.documentElement.dataset.theme);
  facts.lesson = await page.evaluate(() => document.getElementById('lesson-select')?.value);
  const items = await page.locator('nav[aria-label="Lesson sections"] button').evaluateAll((els) => els.map((e) => ({ text: e.innerText.replace(/\s+/g, ' ').trim(), current: e.getAttribute('aria-current') })));
  facts.current = items.find((i) => i.current && i.current !== 'false')?.text.split(',')[0].replace(/\s*•.*$/, '');
  facts.visited = items.filter((i) => /visited|done/i.test(i.text)).length;
  facts.done = items.filter((i) => /done/i.test(i.text)).map((i) => i.text.slice(0, 20));
  const sections = page.locator('nav[aria-label="Lesson sections"] button').filter({ hasNotText: /table of contents/i });
  await sections.nth(1).click(); await page.waitForTimeout(800);
  facts.note = await page.getByRole('textbox', { name: 'My notes' }).inputValue();
  await page.getByRole('button', { name: /^Quiz/ }).click(); await page.waitForTimeout(1200);
  facts.quizMc = await page.locator('input[name="q-bayes-0"]').evaluateAll((els) => els.findIndex((e) => e.checked));
  facts.quizTf = await page.locator('input[name="q-bayes-1"]').evaluateAll((els) => els.findIndex((e) => e.checked));
  facts.quizFree = await page.locator('fieldset.question').nth(4).locator('textarea').inputValue();
  await context.close();
  return facts;
}

/** Garbage in every place the old app keeps something: the new app must still open, on the lesson, without a crash. */
async function brokenData(browser, saved) {
  const garbage = Object.fromEntries(Object.keys(saved).map((key, i) => [key, ['not json', '{"a":1}', '[1,2,{"x":null}]', 'null', '""', '\u0000', '9'.repeat(50)][i % 7]]));
  garbage.ml_theme_v1 = 'purple';
  garbage.ml_lesson = 'no-such-lesson';
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((data) => { if (!sessionStorage.getItem('seeded')) { for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, garbage);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`file://${process.cwd()}/dist-offline/index.html`);
  await page.waitForTimeout(3500);
  const shown = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, sections: document.querySelectorAll('nav[aria-label="Lesson sections"] button').length, heading: document.querySelector('#content h1')?.textContent ?? '' }));
  await context.close();
  return { opens: shown.sections > 1 && shown.heading.length > 0, themeIsKnown: ['light', 'dark'].includes(shown.theme), errors: errors.length };
}

export default async function storage(browser) {
  const legacyPage = await open(browser, 'legacy');
  await useLegacy(legacyPage);
  const legacyData = await dump(legacyPage);
  await legacyPage.context().close();
  const facts = await readBack(browser, legacyData);
  const broken = await brokenData(browser, legacyData);
  return {
    legacy: { all: {
      readBack: { theme: 'light', lesson: 'bayes', current: '§3 Conjugate Priors', done: 1, note: 'my note\nsecond line', quizMc: 1, quizTf: 0, quizFree: 'free text' },
      broken: { opens: true, themeIsKnown: true, errors: 0 },
    } },
    react: { all: {
      readBack: { theme: facts.theme, lesson: facts.lesson, current: facts.current, done: facts.done.length, note: facts.note, quizMc: facts.quizMc, quizTf: facts.quizTf, quizFree: facts.quizFree },
      broken,
    } },
  };
}

export const compare = (a, b) => {
  const problems = [];
  for (const group of Object.keys(a)) {
    for (const key of Object.keys(a[group])) {
      if (JSON.stringify(a[group][key]) !== JSON.stringify(b[group][key])) problems.push(`${group} ${key}: expected ${JSON.stringify(a[group][key])}, new app shows ${JSON.stringify(b[group][key])}`);
    }
  }
  return problems.length ? { kindDiffs: problems, textDiff: false } : null;
};
