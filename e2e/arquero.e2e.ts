import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

const BLOCK = `const raw = [{dept:"Math", score:88}, {dept:"Math", score:91}, {dept:"CS", score:94}];
const tbl = aq.from(raw).groupby("dept").rollup({ avg: d => aq.op.mean(d.score) }).orderby("dept");
return renderAqTable(tbl, "Average score");`;

const LESSON = {
  title: 'Table Lesson',
  sections: [
    {
      id: 's1',
      label: '§1 Tables',
      content: `<h2>Scores</h2>
<div class="aq-wrap" data-aq-title="By department"><script type="text/arquero">${BLOCK}</script></div>
<div id="squares-wrap"></div>
<div class="aq-wrap" data-aq-title="Refused"><script type="text/arquero">return window.nothing.here;</script></div>`,
    },
  ],
  quiz: [],
  tables: { 'squares-wrap': '() => renderAqTable(aq.table({ n: [2, 3], square: [4, 9] }), "Squares")' },
};

const rows = (table: Locator) => table.locator('tr').evaluateAll((all) => all.map((row) => [...row.children].map((cell) => cell.textContent)));

/** Both tables with their rows, and the message for the block that may not be read. */
async function expectTables(scope: Locator) {
  await expect(scope.getByRole('table')).toHaveCount(2);
  expect(await rows(scope.getByRole('table').nth(0))).toEqual([['dept', 'avg'], ['CS', '94.00'], ['Math', '89.50']]);
  expect(await rows(scope.getByRole('table').nth(1))).toEqual([['n', 'square'], ['2.00', '4.00'], ['3.00', '9.00']]);
  await expect(scope.getByText('Cannot read properties of undefined')).toBeVisible();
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
  test(`table scripts ${target}: an imported lesson shows its tables in the player, copies, slides and print`, async ({ page, guard }, testInfo) => {
    test.setTimeout(240_000);
    const file = testInfo.outputPath('tables.json');
    await writeFile(file, JSON.stringify(LESSON));
    await openApp(page, target);
    await openNavigation(page);
    await page.getByLabel('Lesson files to import').setInputFiles(file);
    await expect(page.getByRole('heading', { name: 'Scores' })).toBeVisible();

    const content = page.locator('.lesson-content').first();
    await expectTables(content);
    await testInfo.attach('tables.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

    await openPanel(page, 'Print and Exports');
    await page.getByRole('button', { name: 'Prepare print view' }).click();
    await expectTables(page.getByRole('region', { name: 'Print view' }));
    await page.getByRole('button', { name: 'Close print view' }).click();
    const student = await download(page, 'Download student copy', testInfo.outputPath('student.html'));
    const deck = await download(page, 'Download slide deck', testInfo.outputPath('slides.html'));

    await page.goto(student);
    await expect(page.getByRole('heading', { name: 'Scores' })).toBeVisible();
    await expectTables(page.locator('.lesson-content').first());

    await page.goto(deck);
    const current = page.locator('.reveal .slides > section.present');
    await expect(current.getByRole('heading', { name: 'Table Lesson' })).toBeVisible();
    // Each table gets slides of its own; walk the deck and collect what is shown.
    const seen: string[] = [];
    const total = await page.locator('.reveal .slides > section').count();
    for (let i = 1; i < total; i += 1) {
      await page.keyboard.press('ArrowRight');
      await expect(current.locator('.lesson-content')).toBeVisible();
      // Blocks load when a slide is first shown.
      await expect(current.locator('[data-ml-slot]:empty')).toHaveCount(0);
      seen.push(await current.innerText());
    }
    for (const text of ['Average score', '89.50', 'Squares', 'Cannot read properties of undefined']) expect(seen.join('\n')).toContain(text);
    expect(guard.requests.filter((url) => url.includes('example.org'))).toEqual([]);
  });

  test(`table scripts ${target}: the editor inserts an Arquero block and previews its table`, async ({ page }) => {
    await openApp(page, target);
    await openPanel(page, 'Lesson editor');
    await page.getByRole('button', { name: 'New lesson' }).click();
    await page.locator('.editor-insert select').first().selectOption('arquero');
    await page.getByRole('button', { name: 'Insert block' }).click();
    const preview = page.getByRole('region', { name: 'Section preview' });
    await expect(preview.getByRole('cell', { name: '21.00' })).toBeVisible();
  });
}

test('a wide table scrolls on a phone instead of breaking words', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openApp(page, 'T1');
  await openNavigation(page);
  await page.getByRole('button', { name: /§3/ }).first().click();
  const table = page.locator('.lesson-content').getByRole('table').first();
  await expect(table).toBeVisible();
  // A word or number on two lines has more than one box.
  const broken = await table.locator('th, td').evaluateAll((cells) =>
    cells.filter((cell) => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      return !/\s/.test(cell.textContent ?? '') && range.getClientRects().length > 1;
    }).map((cell) => cell.textContent),
  );
  expect(broken).toEqual([]);
});
