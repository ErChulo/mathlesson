import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

// Lesson JavaScript that the app's own script reader cannot handle (a class, the real Arquero,
// a slider's events) runs in a sandboxed frame (ADR-0037).
const TABLE = `class Row { constructor(n) { this.n = n; } }
const rows = [1, 2, 3].map(n => new Row(n));
const t = aq.from(rows).derive({ cube: d => d.n * d.n * d.n });
return renderAqTable(t, "Cubes");`;
// It reports what it can reach: none of the app's storage or page.
const PROBE = `class Probe {}
const can = (f) => { try { f(); return 'readable'; } catch (e) { return 'blocked'; } };
return '<p>storage ' + can(() => localStorage.length) + ', app ' + can(() => parent.document.title) + '</p><img alt="" onerror="document.title=1">';`;
const BOARD = `class Maker { point() { return board.create('point', [1, 1], {name: 'Sandboxed'}); } }
new Maker().point();`;
const PLOT = `(L, el) => { class S { y(x) { return x * x; } } const s = new S(); Plotly.newPlot(el, [{ x: [1, 2, 3], y: [1, 2, 3].map(x => s.y(x)), name: 'squares' }], L); }`;

const LESSON = {
  title: 'Script Lesson',
  sections: [
    {
      id: 's1',
      label: '§1 Scripts',
      content: `<h2>Scripts</h2>
<div class="aq-wrap" data-aq-title="Cubes"><script type="text/arquero">${TABLE}</script></div>
<div class="aq-wrap" data-aq-title="Reach"><script type="text/arquero">${PROBE}</script></div>
<div class="jsx-wrap" data-title="Mine" style="height:300px;"><script type="text/jsxgraph">${BOARD}</script></div>
<div class="plot" data-plot="mine"></div>`,
    },
  ],
  quiz: [],
  plots: { mine: PLOT },
};

for (const target of targetIds) {
  test.describe(`sandboxed lesson scripts ${target}`, () => {
    test('a table, a board and a chart run, and reach nothing of the app', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'scripts.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LESSON)) });
      await expect(page.locator('.breadcrumb')).toContainText('Scripts');
      const content = page.locator('.lesson-content');

      await expect(content.getByRole('cell', { name: '27.00' })).toBeVisible();
      await expect(content.getByText('storage blocked, app blocked')).toBeVisible();
      await expect(content.locator('img[onerror]')).toHaveCount(0);
      await expect(content.frameLocator('iframe[title="Mine"]').getByText('Sandboxed')).toBeVisible();
      await expect(content.locator('iframe[title="Mine"]')).toHaveAttribute('sandbox', 'allow-scripts');
      await expect(content.locator('.plotly-block .main-svg').first()).toBeVisible();
      await expect(content.locator('.unsupported-block')).toHaveCount(0);
    });

    test('a sandboxed board takes the theme: see-through, with light text on dark', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'scripts.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LESSON)) });
      await expect(page.locator('.breadcrumb')).toContainText('Scripts');
      if ((await page.locator('html').getAttribute('data-theme')) !== 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
      const frame = page.locator('iframe[title="Mine"]');
      // A frame whose color scheme differs from its page is painted opaque.
      await expect(frame).toHaveCSS('color-scheme', 'normal');
      const text = await page.locator('.lesson-content h2').first().evaluate(() => getComputedStyle(document.body).color);
      const label = page.frameLocator('iframe[title="Mine"]').getByText('Sandboxed');
      await expect(label).toHaveCSS('color', text);
    });

    test('an exploration formula the app cannot read is computed in the sandbox, and reaches nothing', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      // The second curve is flat at 1 only if both the storage and the app's page refuse it.
      const reach = `(x,p) => { let n = 0; try { localStorage.length; } catch { n += 0.5; } try { parent.document.title; } catch { n += 0.5; } return n * p.k; }`;
      const widget = `<div class="explore-widget" data-explore="2d" data-title="Reach" data-params='[{"id":"k","label":"Scale","min":1,"max":5,"step":1,"value":1}]' data-fn="${reach}"></div>`;
      const lesson = { title: 'Curve', quiz: [], sections: [{ id: 's1', label: 'Curve', content: widget }] };
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'curve.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(lesson)) });
      await expect(page.locator('.breadcrumb')).toContainText('Curve');
      // At phone size the drawer covers the lesson until it is closed.
      await page.keyboard.press('Escape');
      const chart = page.locator('.exploration .js-plotly-plot');
      await expect(chart).toBeVisible();
      const top = () => chart.evaluate((el) => Math.max(...(el as unknown as { data: { y: number[] }[] }).data[0].y));
      await expect.poll(top).toBe(1);
      await page.getByRole('slider', { name: /Scale/ }).fill('4');
      await expect.poll(top).toBe(4);
      await expect(page.locator('iframe')).toHaveCount(0);
    });

    test('a chart that handles its own click redraws and writes under it (ADR-0037)', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      const plot = `(L, el) => {
        const note = document.createElement('p'); el.parentNode.appendChild(note);
        Plotly.newPlot(el, [{ x: [1, 2, 3], y: [1, 2, 3], mode: 'markers', marker: { size: 24 } }], L).then(() => {
          el.on('plotly_click', (event) => {
            const point = event.points[0];
            note.innerHTML = 'Picked ' + point.x + ' of ' + point.data.x.length + '<a href="javascript:alert(1)">bad link</a>';
            Plotly.restyle(el, { 'marker.color': 'rgb(0, 128, 0)' }, [0]);
            Plotly.relayout(el, { 'xaxis.title.text': 'picked' });
          });
        });
      }`;
      const lesson = { title: 'Click', quiz: [], plots: { pick: plot }, sections: [{ id: 's1', label: 'Click', content: '<div class="plot" data-plot="pick"></div>' }] };
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'click.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(lesson)) });
      await expect(page.locator('.breadcrumb')).toContainText('Click');
      await page.keyboard.press('Escape');
      const content = page.locator('.lesson-content');
      const point = content.locator('.scatterlayer .point').nth(1);
      await expect(point).toBeVisible();
      await point.scrollIntoViewIfNeeded();
      const box = (await point.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.up();
      await expect(content.getByText('Picked 2 of 3')).toBeVisible();
      await expect(content.locator('.xtitle')).toHaveText('picked');
      await expect(content.locator('.scatterlayer .point').first()).toHaveCSS('fill', 'rgb(0, 128, 0)');
      await expect(content.locator('a[href^="javascript"]')).toHaveCount(0);
    });

    test('a lesson script has no network', async ({ page, guard }) => {
      // The refusal itself is a Content-Security-Policy message.
      guard.expectViolations();
      await openApp(page, target);
      await openNavigation(page);
      const code = `class Ask {}
board.create('point', [0, 0], {name: 'waiting'});
fetch('https://example.org/').then(() => board.create('text', [0, 2, 'network open']), () => board.create('text', [0, 2, 'network blocked']));`;
      const lesson = { title: 'Net', quiz: [], sections: [{ id: 's1', label: 'Net', content: `<div class="jsx-wrap" data-title="Net" style="height:260px;"><script type="text/jsxgraph">${code}</script></div>` }] };
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'net.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(lesson)) });
      await expect(page.locator('.lesson-content').frameLocator('iframe[title="Net"]').getByText('network blocked')).toBeVisible();
      expect(guard.requests.filter((url) => url.includes('example.org'))).toEqual([]);
    });
  });
}
