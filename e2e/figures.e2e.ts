import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

const script = (code: string) => `<script type="text/jsxgraph">${code}</script>`;
const board = (title: string, code: string) => `<div class="jsx-wrap" data-jsx="${title}" data-title="${title}" style="height:300px;">${script(code)}</div>`;

// The board of the v4.9.22 manual, and one of the built-in boards written out as lesson code.
const LINE = `const A = board.create('point', [-2, 1], {name:'A'});
const B = board.create('point', [2, 1], {name:'B'});
board.create('line', [A, B], {strokeColor:'#5ecbff', strokeWidth:2});`;
const TANGENT = `const f = function(x) { return 0.1*x*x*x - x + 1; };
const curve = board.create('functiongraph', [f, -5, 5], {strokeColor:'#5ecbff', strokeWidth:2.5});
const P = board.create('glider', [1, f(1), curve], {name:'P', size:6});
board.create('tangent', [P], {dash:2});
board.create('text', [-4.5, 3.8, function() { return 'x = ' + P.X().toFixed(2); }]);
P.on('drag', () => board.update());`;
// One of every kind of element a script may make.
const EVERYTHING = `const A = board.create('point', [-3, 0], {name:'A'});
const B = board.create('point', [3, 0], {name:'B'});
const C = board.create('point', [0, 3], {name:'C'});
const l = board.create('line', [A, B]);
board.create('segment', [A, C]); board.create('arrow', [B, C]);
const c = board.create('circle', [C, 1]); board.create('circle', ['A', 'B']);
board.create('midpoint', [A, B]); board.create('glider', [1, 0, l]);
board.create('arc', [A, B, C]); board.create('sector', [A, B, C]);
board.create('angle', [B, A, C]); board.create('nonreflexangle', [B, A, C]); board.create('reflexangle', [B, A, C]);
board.create('polygon', [A, B, C]); board.create('regularpolygon', [A, B, 4]);
const g = board.create('functiongraph', ['x^2/4 - 2', -4, 4]);
board.create('curve', [t => 2*Math.cos(t), t => Math.sin(t), 0, 6]);
board.create('normal', [c, C]); board.create('perpendicular', [l, C]); board.create('parallel', [l, C]);
board.create('perpendicularsegment', [l, C]); board.create('orthogonalprojection', [C, l]);
board.create('intersection', [l, c, 0]); board.create('otherintersection', [l, c, A]);
board.create('reflection', [C, l]); board.create('mirrorpoint', [A, C]); board.create('mirrorelement', [A, C]);
board.create('bisector', [B, A, C]); board.create('circumcircle', [A, B, C]); board.create('circumcenter', [A, B, C]);
board.create('incircle', [A, B, C]); board.create('incenter', [A, B, C]);
board.create('ellipse', [A, B, C]); board.create('hyperbola', [A, B, C]); board.create('parabola', [C, l]);
board.create('conic', [1, 1, -1, 0, 0, 0]);
board.create('integral', [[-1, 1], g]); board.create('derivative', [g]); board.create('riemannsum', [x => x, 5, 'middle', 0, 2]);
const s = board.create('slider', [[-4, -4], [2, -4], [0, 1, 3]], {name:'k'});
board.create('text', [-4, 4, () => 'k = ' + s.Value().toFixed(1)]);
board.create('axis', [[0, 0], [1, 1]]); board.create('grid', []); board.create('inequality', [l]);`;

const PLOT = `(L, el) => {
  const xs = Array.from({length: 50}, (_, i) => i / 49);
  Plotly.newPlot(el, [
    { x: xs, y: xs.map(x => x * (1 - x)), name: 'curve', mode: 'lines', line: {color: '#5ecbff'} },
    { x: [0.2, 0.8], y: [0.1, 0.2], type: 'bar', name: 'bars', width: Array(2).fill(0.1) },
  ], { ...L, xaxis: {...L.xaxis, title: 'p'} }, {displayModeBar: false, responsive: true});
}`;

const LESSON = {
  title: 'Figure Lesson',
  sections: [
    {
      id: 's1',
      label: '§1 Figures',
      content: `<h2>Charts</h2><div class="plot" data-plot="mine"></div>
<h2>Boards</h2>${board('Line', LINE)}${board('Tangent', TANGENT)}${board('All', EVERYTHING)}
${board('Refused', `board.create('nothing', []);`)}`,
    },
  ],
  quiz: [],
  plots: { mine: PLOT },
};

/** The chart, the three boards, and the message for the board that may not be drawn. */
async function expectFigures(scope: Locator) {
  await expect(scope.locator('.js-plotly-plot .scatterlayer path.js-line')).toHaveCount(1);
  await expect(scope.locator('.js-plotly-plot .barlayer .point')).toHaveCount(2);
  const boards = scope.locator('.geometry-board');
  await expect(boards).toHaveCount(4);
  await expect(boards.nth(0).locator('svg text').filter({ hasText: /^A$/ })).toHaveCount(1);
  await expect(boards.nth(1).locator('svg text').filter({ hasText: 'x = 1.00' })).toHaveCount(1);
  await expect(boards.nth(2).locator('svg text').filter({ hasText: /^k = 1\.0$/ })).toHaveCount(1);
  for (const i of [0, 1, 2]) await expect(boards.nth(i).locator('.renderer-diagnostic')).toHaveCount(0);
  await expect(boards.nth(3).locator('.renderer-diagnostic')).toContainText('Geometry board:');
}

async function openPanel(page: Page, name: string) {
  await openNavigation(page);
  const advanced = page.getByRole('button', { name: 'Advanced panels' });
  if ((await advanced.getAttribute('aria-expanded')) !== 'true') {
    await advanced.click();
    await openNavigation(page);
  }
  await page.getByRole('button', { name }).click();
}

async function download(page: Page, button: string, path: string) {
  const event = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: button }).click();
  await (await event).saveAs(path);
  await writeFile(path, await readFile(path));
  return pathToFileURL(path).href;
}

for (const target of targetIds) {
  test(`lesson figures ${target}: charts and boards are drawn in the player, copies, slides and print`, async ({ page, guard }, testInfo) => {
    test.setTimeout(240_000);
    const file = testInfo.outputPath('figures.json');
    await writeFile(file, JSON.stringify(LESSON));
    await openApp(page, target);
    await openNavigation(page);
    await page.getByLabel('Lesson files to import').setInputFiles(file);
    await expect(page.getByRole('heading', { name: 'Boards' })).toBeVisible();
    // On a phone the menu is still open over the lesson after an import; choosing the section closes it.
    await openNavigation(page);
    await page.getByRole('button', { name: /§1 Figures/ }).click();
    const content = page.locator('.lesson-content').first();
    const main = page.locator('main');
    await expectFigures(main);
    await expect(content).toBeVisible();

    // The point moves when dragged, and the text that reads it follows.
    const tangent = page.locator('.geometry-board').nth(1);
    await tangent.scrollIntoViewIfNeeded();
    const at = (await tangent.locator('.jxgbox').boundingBox())!;
    const start = { x: at.x + at.width * 0.6, y: at.y + at.height * 0.49 };
    // Nothing may be over the point that is about to be dragged.
    await expect.poll(() => page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('.jxgbox')), start)).toBe(true);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + at.width * 0.2, start.y, { steps: 8 });
    await page.mouse.up();
    await expect(tangent.locator('svg text').filter({ hasText: 'x = 1.00' })).toHaveCount(0);
    await testInfo.attach('figures.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

    await openPanel(page, 'Print and Exports');
    await page.getByRole('button', { name: 'Prepare print view' }).click();
    await expectFigures(page.getByRole('region', { name: 'Print view' }));
    await page.getByRole('button', { name: 'Close print view' }).click();
    const student = await download(page, 'Download student copy', testInfo.outputPath('student.html'));
    const deck = await download(page, 'Download slide deck', testInfo.outputPath('slides.html'));

    await page.goto(student);
    await expect(page.getByRole('heading', { name: 'Boards' })).toBeVisible();
    await expectFigures(page.locator('main'));

    await page.goto(deck);
    const current = page.locator('.reveal .slides > section.present');
    await expect(current.getByRole('heading', { name: 'Figure Lesson' })).toBeVisible();
    // A slide is filled when first shown, but a board is only made while its slide is on screen. So flip
    // to the end without waiting, as a quick reader would, then return to each board's slide.
    const total = await page.locator('.reveal .slides > section').count();
    for (let i = 1; i < total; i += 1) await page.keyboard.press('ArrowRight');
    const sections = page.locator('.reveal .slides > section');
    await expect(sections.locator('.geometry-board')).toHaveCount(4);
    for (let i = 0; i < total; i += 1) {
      const boards = sections.nth(i).locator('.geometry-board');
      if (!(await boards.count())) continue;
      await page.evaluate((index) => { window.location.hash = `#/${index}`; }, i);
      // Drawn here, or (the refused one) in its sandbox frame.
      for (const board of await boards.all()) await expect(board.locator('svg, iframe').first()).toBeAttached();
    }
    const drawn = page.locator('.reveal .slides');
    await expect(drawn.locator('.geometry-board svg')).toHaveCount(3);
    await expect(drawn.locator('.geometry-board iframe')).toHaveCount(1);
    await expect(drawn.locator('.geometry-board')).toHaveCount(4);
    await expect(drawn.locator('.js-plotly-plot')).toHaveCount(1);
    expect(guard.requests.filter((url) => url.includes('example.org'))).toEqual([]);
  });

  test(`lesson figures ${target}: the editor inserts a board from code and previews it`, async ({ page }) => {
    await openApp(page, target);
    await openPanel(page, 'Lesson editor');
    await page.getByRole('button', { name: 'New lesson' }).click();
    await page.locator('.editor-insert select').first().selectOption('jsxgraph-code');
    await page.getByRole('button', { name: 'Insert block' }).click();
    const preview = page.getByRole('region', { name: 'Section preview' });
    await expect(preview.locator('.geometry-board svg text').filter({ hasText: /^B$/ })).toHaveCount(1);
  });
}
