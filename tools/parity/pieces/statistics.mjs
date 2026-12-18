// Piece 3b: Statistics. Every operation, every distribution, good and bad parameters and data.
// Compares the status line and every number in the raw result (to 9 digits). Simulations are random, so only their
// status and the number of values are compared.
import { open } from '../lib.mjs';

const CASES = [];
const add = (op, dist, params, data) => CASES.push({ op, dist, params, data });
const DATA = ['1, 2, 3, 4, 5, 6, 7, 8, 9, 10', '5', '2, 2, 2, 2', '-3, 0, 3, 100', '1 2 3 4', '1;2;3', '1,2,a,4', '', '0.1, 0.25, 0.3', '3\n1\n2'];
for (const data of DATA) add('summary', 'normal', '0,1', data);
const PARAMS = { normal: ['0,1', '5,2', '0,0', '0,-1', 'abc', '', '1'], exponential: ['1', '0.5', '0', '-2', 'x'], gamma: ['2,1', '0.5,3', '0,1', '2,0', 'a,b'], binomial: ['10,0.5', '1,1', '0,0.3', '10,1.5', '2.5,0.5'], poisson: ['3', '0.1', '0', '-1', 'k'] };
for (const [dist, list] of Object.entries(PARAMS)) for (const params of list) { add('distribution', dist, params, ''); }
for (const dist of Object.keys(PARAMS)) add('simulation', dist, PARAMS[dist][0], '');
for (const data of ['1,2\n2,4\n3,7', '1,1\n2,2\n3,3', '1,1\n1,2\n1,3', '1,2', '', '1,2,3\n4,5,6', 'a,b\n1,2', '1, 10\n2, 8\n3, 7\n4, 3']) add('regression', 'normal', '0,1', data);
for (const data of ['', '65, 0.0068\n66, 0.0075\n67, 0.0083', '0, 0.01\n1, 0.02', 'x', '65,2\n66,0.1']) add('life-table', 'normal', '0,1', data);

const flat = (text) => (text ?? '').replace(/[⚠✓✗]/g, '').replace(/\s+/g, ' ').trim();

export default async function statistics(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    const page = await open(browser, name);
    if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="statistics"]').click());
    else { await page.getByRole('button', { name: 'Advanced panels' }).click(); await page.getByRole('button', { name: 'Statistics' }).click(); }
    await page.waitForTimeout(800);
    for (const [index, c] of CASES.entries()) {
      const key = `${index} ${c.op} ${c.dist} | ${c.params} | ${JSON.stringify(c.data)}`;
      if (name === 'legacy') {
        await page.evaluate((c) => {
          document.getElementById('stat-op').value = c.op;
          document.getElementById('stat-op').dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('stat-dist').value = c.dist;
          document.getElementById('stat-dist').dispatchEvent(new Event('change', { bubbles: true }));
          document.getElementById('stat-params').value = c.params;
          document.getElementById('stat-data').value = c.data;
          document.getElementById('stat-run').click();
        }, c);
        await page.waitForTimeout(600);
        out[name][key] = await page.evaluate(() => ({ status: document.getElementById('stat-status').innerText, rows: [...document.querySelectorAll('#stat-output tr')].map((r) => [...r.children].map((c) => c.innerText.trim()).join(' = ')) }));
      } else {
        await page.locator('form select').nth(0).selectOption(c.op);
        await page.locator('form select').nth(1).selectOption(c.dist);
        await page.locator('form input.answer-input').fill(c.params);
        await page.locator('form textarea').fill(c.data);
        await page.getByRole('button', { name: 'Run', exact: true }).click();
        await page.waitForTimeout(600);
        out[name][key] = await page.evaluate(() => ({ status: document.querySelector('[role=status][aria-label=Result]')?.innerText, rows: [...document.querySelectorAll('main table tr')].map((r) => [...r.children].map((c) => c.innerText.trim()).join(' = ')) }));
      }
    }
    await page.context().close();
  }
  return out;
}

export const compare = (a, b) => {
  const problems = [];
  const ra = a.rows.length > 0, rb = b.rows.length > 0;
  if (ra !== rb) return { kindDiffs: [`one app gave no table: legacy "${flat(a.status)}" vs react "${flat(b.status)}"`], textDiff: false };
  if (!ra) return flat(a.status) === flat(b.status) ? null : { kindDiffs: [`message "${flat(a.status)}" vs "${flat(b.status)}"`], textDiff: false };
  // A simulation is random: compare only its row labels.
  const simulated = a.rows.some((row) => /^(sample|simulated|draws)/i.test(row)) && a.rows.some((row) => /seed|draws|simulat/i.test(row));
  const cut = (rows) => (simulated ? rows.map((row) => row.split(' = ')[0]) : rows);
  const x = cut(a.rows), y = cut(b.rows);
  if (x.length !== y.length) problems.push(`${x.length} rows vs ${y.length}`);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) problems.push(`"${x[i]}" vs "${y[i]}"`);
  return problems.length ? { kindDiffs: problems.slice(0, 4), textDiff: false } : null;
};
