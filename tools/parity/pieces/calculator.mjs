// Piece 3a: the Calculator. Every operation on several inputs, including bad ones and a substitution.
// Compares the status line and the "result:" line.
import { createRequire } from 'node:module';
import { open } from '../lib.mjs';
const { evaluate } = createRequire(process.cwd() + '/package.json')('mathjs');

const CASES = [];
const add = (op, input, variable = 'x', subs = '') => CASES.push({ op, input, variable, subs });
for (const op of ['evaluate', 'simplify', 'expand', 'factor', 'differentiate', 'integrate', 'solve', 'substitute', 'latex']) {
  add(op, 'x^2+3x+2');
  add(op, '(x+1)^3');
  add(op, 'sin(x)*cos(x)');
  add(op, 'x^2-4=0');
  add(op, 'e^(2x)');
  add(op, '1/(1+x^2)');
  add(op, '2+3*4');
  add(op, '5 cm to inch');
  add(op, '1/(');
  add(op, '');
  add(op, '   ');
  add(op, 'y^2+x', 'y');
  add(op, 'x^2+y', 'x', 'y=3');
  add(op, 'x+1', 'x', 'x=2');
  add(op, 'sqrt(-4)');
  add(op, '1/0');
  add(op, 'foo(3)');
  add(op, '\\frac{x}{2}');
}

const flat = (text) => (text ?? '').replace(/[⚠✓✗]/g, '').replace(/\s+/g, ' ').trim();

export default async function calculator(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    const page = await open(browser, name);
    if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="calculator"]').click());
    else {
      await page.getByRole('button', { name: 'Advanced panels' }).click();
      await page.getByRole('button', { name: 'Calculator' }).click();
    }
    await page.waitForTimeout(800);
    for (const [index, c] of CASES.entries()) {
      if (name === 'legacy') {
        await page.evaluate((c) => {
          document.getElementById('calc-input').value = c.input;
          document.getElementById('calc-op').value = c.op;
          document.getElementById('calc-var').value = c.variable;
          document.getElementById('calc-subs').value = c.subs;
          document.getElementById('calc-run').click();
        }, c);
        await page.waitForTimeout(500);
        out[name][`${index} ${c.op} | ${c.input} | ${c.variable} | ${c.subs}`] = await page.evaluate(() => ({ status: document.getElementById('calc-status').innerText, raw: document.getElementById('calc-raw').innerText }));
      } else {
        await page.getByLabel('Expression or equation').fill(c.input);
        await page.getByLabel('Operation').selectOption(c.op);
        await page.getByLabel('Variable').fill(c.variable);
        await page.getByLabel('Substitutions').fill(c.subs);
        await page.getByRole('button', { name: 'Run', exact: true }).click();
        await page.waitForTimeout(500);
        out[name][`${index} ${c.op} | ${c.input} | ${c.variable} | ${c.subs}`] = await page.evaluate(() => {
          const r = document.querySelector('[role=status][aria-label=Result]');
          const pre = r.querySelector('pre')?.innerText;
          return { status: pre ? '' : r.innerText, raw: pre ?? 'No result.', done: !!pre };
        });
      }
    }
    await page.context().close();
  }
  return out;
}

// Two results are the same when they have the same value at a few points (terms in another order, for example).
const sameValue = (a, b) => {
  try {
    return [[0.7, 1.3], [2.1, -0.4], [3.3, 0.9]].every(([x, y]) => {
      const left = evaluate(a, { x, y }), right = evaluate(b, { x, y });
      return typeof left === 'number' && typeof right === 'number' && Math.abs(left - right) <= 1e-6 * Math.max(1, Math.abs(left));
    });
  } catch { return false; }
};
const result = (raw) => /result: (.*)/.exec(raw)?.[1]?.trim() ?? flat(raw);
export const compare = (a, b) => {
  const problems = [];
  // A good run: the old app says "completed with <engine>", the new one says "Done." (not shown here).
  const ok = (x) => x.done ?? /completed/.test(x.status);
  if (ok(a) !== ok(b)) problems.push(`one app gave no result: legacy "${flat(a.status)}" vs react "${flat(b.status)}"`);
  else if (!ok(a)) { if (flat(a.status) !== flat(b.status)) problems.push(`message "${flat(a.status)}" vs "${flat(b.status)}"`); }
  else if (result(a.raw) !== result(b.raw) && !sameValue(result(a.raw), result(b.raw))) problems.push(`result "${result(a.raw)}" vs "${result(b.raw)}"`);
  return problems.length ? { kindDiffs: problems, textDiff: false } : null;
};
