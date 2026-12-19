// Piece 9: a lesson that was exported by v4.9.22 and imported into both apps. Compared: every section as drawn, and the
// quiz answered right, wrong and not at all.
import { readFileSync } from 'node:fs';
import { open, signature } from '../lib.mjs';
import { compare as compareSection } from './lessons.mjs';

const KEYS = (process.env.LESSONS ?? 'demo,bayes,annuity,calculus').split(',');
const lessonFile = (key) => ({ name: `${key}.json`, mimeType: 'application/json', buffer: readFileSync(`${process.cwd()}/tools/parity/fixtures/lessons/${key}.json`) });

async function importInto(page, name, key) {
  if (name === 'legacy') {
    await page.setInputFiles('#quick-import-input', lessonFile(key));
    await page.waitForTimeout(2500);
    const value = await page.evaluate((title) => [...document.querySelectorAll('#lesson-select option')].find((o) => o.text.includes('★') && o.text.includes(title)).value, JSON.parse(lessonFile(key).buffer).title);
    await page.selectOption('#lesson-select', value);
  } else {
    await page.getByLabel('Lesson files to import').setInputFiles(lessonFile(key));
    await page.waitForTimeout(2500);
    await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(1500);
}

const sectionNav = (legacy) => (legacy ? [...document.querySelectorAll('#section-nav .nav-item')] : [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText)));

async function sections(page, name) {
  const out = {};
  const count = await page.evaluate((legacy) => (legacy ? [...document.querySelectorAll('#section-nav .nav-item')] : [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText))).length, name === 'legacy');
  for (let i = 0; i < count; i++) {
    await page.evaluate(({ i, legacy }) => (legacy ? [...document.querySelectorAll('#section-nav .nav-item')] : [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText)))[i].click(), { i, legacy: name === 'legacy' });
    await page.waitForTimeout(1500);
    await page.evaluate(async () => {
      for (const el of document.querySelectorAll('[data-plot], .plot, .jxgbox, .mermaid, .exercise-widget, .explore-widget, canvas, table')) { el.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 250)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1500);
    out[`#${i}`] = await page.evaluate(signature);
  }
  return out;
}

async function quiz(page, name, key, scenario) {
  const lesson = JSON.parse(lessonFile(key).buffer);
  if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="quiz"]').click());
  else await page.getByRole('button', { name: /^Quiz/ }).click();
  await page.waitForTimeout(1200);
  const number = (text) => Number(String(text).replace(/\\frac\{(\d+)\}\{(\d+)\}/, (_m, a, b) => String(a / b)).replace(/^(\d+)\/(\d+)$/, (_m, a, b) => String(a / b)));
  for (const [index, q] of lesson.quiz.entries()) {
    if (scenario === 'empty') break;
    const right = scenario === 'right';
    const value = q.type === 'mc' ? (right ? q.answer : (q.answer + 1) % q.options.length) : q.type === 'tf' ? (right ? q.answer : !q.answer) : q.type === 'free' ? 'free text' : right ? q.answer : 'qqq';
    if (name === 'legacy') {
      await page.evaluate(({ index, q, value }) => {
        if (q.type === 'mc') document.querySelector(`.mc-opt[data-qi="${index}"][data-oi="${value}"]`).click();
        else if (q.type === 'tf') document.querySelector(`.tf-btn[data-qi="${index}"][data-val="${value}"]`).click();
        else if (q.type === 'free') { const t = document.getElementById(`free-${index}`); t.value = value; t.dispatchEvent(new Event('input', { bubbles: true })); }
        else { const f = document.querySelectorAll('#quiz-questions .q-card')[index].querySelector('math-field'); f.setValue(value); f.dispatchEvent(new Event('input', { bubbles: true })); }
      }, { index, q, value });
    } else {
      const card = page.locator('fieldset.question').nth(index);
      if (q.type === 'mc') await card.locator('input[type=radio]').nth(value).check();
      else if (q.type === 'tf') await card.locator('input[type=radio]').nth(value ? 0 : 1).check();
      else if (q.type === 'free') await card.locator('textarea').fill(value);
      else await page.evaluate(({ index, value }) => { const f = document.querySelectorAll('fieldset.question')[index].querySelector('math-field'); f.setValue(value); f.dispatchEvent(new Event('input', { bubbles: true })); }, { index, value });
    }
  }
  void number;
  if (name === 'legacy') await page.evaluate(() => [...document.querySelectorAll('#panel-quiz button')].find((b) => /Submit/.test(b.innerText)).click());
  else await page.getByRole('button', { name: 'Submit quiz' }).click();
  await page.waitForTimeout(3500);
  return page.evaluate((legacy) => {
    const text = (document.querySelector('#panel-quiz') ?? document.querySelector('#content')).innerText.replace(/\s+/g, ' ');
    const m = /(\d+)%\s*(\d+)\/(\d+)\s*auto-graded\s*·\s*(Excellent|Good|Fair|Needs Review)/.exec(text);
    const flat = (t) => (t ?? '').replace(/[✓✗📝]/g, '').replace(/\s+/g, ' ').trim();
    const items = legacy ? [...document.querySelectorAll('#quiz-questions .q-card')].map((c) => flat(c.querySelector('.q-result')?.innerText)) : [...document.querySelectorAll('fieldset.question')].map((c) => flat(c.querySelector('.question-result strong')?.innerText));
    return { score: m ? `${m[1]}% ${m[2]}/${m[3]} ${m[4]}` : 'no score', items };
  }, name === 'legacy');
}

export default async function imported(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    for (const key of KEYS) {
      let page = await open(browser, name);
      await importInto(page, name, key);
      for (const [id, value] of Object.entries(await sections(page, name))) out[name][`${key}${id}`] = value;
      await page.context().close();
      for (const scenario of ['empty', 'right', 'wrong']) {
        page = await open(browser, name);
        await importInto(page, name, key);
        out[name][`${key}/quiz-${scenario}`] = await quiz(page, name, key, scenario);
        await page.context().close();
      }
    }
  }
  return out;
}

export const compare = (a, b) => {
  if (a.kinds) return compareSection(a, b);
  const problems = [];
  if (a.score !== b.score) problems.push(`score "${a.score}" vs "${b.score}"`);
  a.items.forEach((item, i) => { if (item !== b.items[i]) problems.push(`question ${i + 1}: "${item}" vs "${b.items[i]}"`); });
  return problems.length ? { kindDiffs: problems, textDiff: false } : null;
};
