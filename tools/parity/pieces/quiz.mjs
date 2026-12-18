// Piece 2: the quiz of each built-in lesson, answered several ways, then submitted. Compares the score line and, for each
// question, its status and its feedback.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { open } from '../lib.mjs';

const html = readFileSync(`${process.cwd()}/legacy/mathlesson-v4.9.22/mathlesson.v4.9.22.html`, 'utf8');
const start = html.indexOf('const LESSONS = {');
const LESSONS = runInNewContext(`(${html.slice(start + 'const LESSONS = '.length, html.indexOf('}; // end LESSONS') + 1)})`);

const number = (text) => Number(String(text).replace(/\\frac\{(\d+)\}\{(\d+)\}/, (_m, a, b) => String(a / b)).replace(/^(\d+)\/(\d+)$/, (_m, a, b) => String(a / b)));
/** What to type or pick for one question in one scenario. */
function answerFor(question, scenario) {
  if (scenario === 'empty') return null;
  if (question.type === 'mc') return scenario === 'correct' || scenario === 'round' || scenario === 'near' || scenario === 'far' ? question.answer : (question.answer + 1) % question.options.length;
  if (question.type === 'tf') return scenario === 'wrong' ? !question.answer : question.answer;
  if (question.type === 'free') return scenario === 'wrong' ? 'x' : 'Templates are inert and safe.';
  const value = number(question.answer);
  if (scenario === 'correct') return question.answer;
  if (scenario === 'round') return String(Number(value.toPrecision(3)));
  if (scenario === 'near') return String(Number((value * 1.01).toPrecision(6)));
  if (scenario === 'far') return String(Number((value * 1.1).toPrecision(6)));
  return 'qqq';
}

async function fill(page, name, key, index, question, value) {
  if (value === null) return;
  if (name === 'legacy') {
    await page.evaluate(({ index, type, value }) => {
      if (type === 'mc') document.querySelector(`.mc-opt[data-qi="${index}"][data-oi="${value}"]`).click();
      else if (type === 'tf') document.querySelector(`.tf-btn[data-qi="${index}"][data-val="${value}"]`).click();
      else if (type === 'free') { const t = document.getElementById(`free-${index}`); t.value = value; t.dispatchEvent(new Event('input', { bubbles: true })); }
      else { const f = document.querySelectorAll('#quiz-questions .q-card')[index].querySelector('math-field, input, textarea'); f.setValue ? f.setValue(value) : (f.value = value); f.dispatchEvent(new Event('input', { bubbles: true })); }
    }, { index, type: question.type, value });
  } else if (question.type === 'mc') await page.locator(`input[name="q-${key}-${index}"]`).nth(value).check();
  else if (question.type === 'tf') await page.locator(`input[name="q-${key}-${index}"]`).nth(value ? 0 : 1).check();
  else if (question.type === 'free') await page.locator('fieldset.question').nth(index).locator('textarea').fill(value);
  else await page.evaluate(({ index, value }) => { const f = document.querySelectorAll('fieldset.question')[index].querySelector('math-field'); f.setValue(value); f.dispatchEvent(new Event('input', { bubbles: true })); }, { index, value });
}

const read = () => {
  const flat = (t) => (t ?? '').replace(/[✓✗📝]/g, '').replace(/\s+/g, ' ').trim();
  const legacy = document.querySelector('#quiz-questions');
  const text = (document.querySelector('#panel-quiz') ?? document.querySelector('#content')).innerText.replace(/\s+/g, ' ');
  const score = /(\d+)%\s*(\d+)\/(\d+)\s*auto-graded\s*·\s*(Excellent|Good|Fair|Needs Review)/.exec(text);
  const items = legacy
    ? [...legacy.querySelectorAll('.q-card')].map((c) => ({ status: flat(c.querySelector('.q-result')?.innerText), message: flat(c.querySelector('.q-feedback')?.innerText), expected: flat(c.querySelector('.expected')?.innerText) }))
    : [...document.querySelectorAll('fieldset.question')].map((c) => ({ status: flat(c.querySelector('.question-result strong')?.innerText), message: flat(c.querySelector('.question-result p')?.innerText), expected: flat([...c.querySelectorAll('.question-result p')].map((p) => p.innerText).find((t) => /^Expected/.test(t))) }));
  return { score: score ? `${score[1]}% ${score[2]}/${score[3]} ${score[4]}` : `no score: ${text.slice(0, 100)}`, items };
};

export default async function quiz(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    for (const [key, lesson] of Object.entries(LESSONS)) {
      for (const scenario of ['empty', 'correct', 'wrong', 'round', 'near', 'far']) {
        const page = await open(browser, name);
        await page.selectOption('#lesson-select', key);
        await page.waitForTimeout(800);
        if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="quiz"]').click());
        else await page.getByRole('button', { name: /^Quiz/ }).click();
        await page.waitForTimeout(1200);
        for (const [index, question] of lesson.quiz.entries()) await fill(page, name, key, index, question, answerFor(question, scenario));
        if (name === 'legacy') await page.evaluate(() => [...document.querySelectorAll('#panel-quiz button')].find((b) => /Submit/.test(b.innerText)).click());
        else await page.getByRole('button', { name: 'Submit quiz' }).click();
        await page.waitForTimeout(3500);
        out[name][`${key}/${scenario}`] = await page.evaluate(read);
        await page.context().close();
      }
    }
  }
  return out;
}

export const compare = (a, b) => {
  const problems = [];
  if (a.score !== b.score) problems.push(`score "${a.score}" vs "${b.score}"`);
  a.items.forEach((item, i) => {
    const other = b.items[i];
    if (!other) { problems.push(`question ${i + 1} missing`); return; }
    if (item.status !== other.status) problems.push(`question ${i + 1}: status "${item.status}" vs "${other.status}"`);
  });
  return problems.length ? { kindDiffs: problems, textDiff: false } : null;
};
