import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

// Lesson JavaScript runs in the app's page, as in v4.9.22 (ADR-0038).
const TABLE = `class Row { constructor(n) { this.n = n; } }
const rows = [1, 2, 3].map(n => new Row(n));
const t = aq.from(rows).derive({ cube: d => d.n * d.n * d.n });
return renderAqTable(t, "Cubes");`;
// It reports what it can reach: the page's own storage and document.
const PROBE = `localStorage.setItem('probe', 'mine');
return '<p>storage ' + localStorage.getItem('probe') + ', title ' + typeof document.title + '</p>';`;
const BOARD = `class Maker { point() { return board.create('point', [1, 1], {name: 'Scripted'}); } }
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
  test.describe(`lesson scripts ${target}`, () => {
    test('a table, a board and a chart run in the page', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'scripts.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LESSON)) });
      await expect(page.locator('.breadcrumb')).toContainText('Scripts');
      const content = page.locator('.lesson-content');

      await expect(content.getByRole('cell', { name: '27.00' })).toBeVisible();
      await expect(content.getByText('storage mine, title string')).toBeVisible();
      await expect(content.locator('.jxgbox').getByText('Scripted')).toBeVisible();
      await expect(page.locator('iframe')).toHaveCount(0);
      await expect(content.locator('.plotly-block .main-svg').first()).toBeVisible();
      await expect(content.locator('.unsupported-block')).toHaveCount(0);
    });

    test('lesson HTML works as written: its own style, controls and handlers', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      const content = `<h2>Own</h2><style>.mine { color: rgb(1, 2, 3); }</style><p class="mine" id="out">nothing</p>
<input id="n" aria-label="Number" value="6"><button type="button" onclick="document.getElementById('out').textContent = 'twice ' + 2 * document.getElementById('n').value">Double</button>
<canvas id="own" width="10" height="10"></canvas><a href="javascript:document.getElementById('out').textContent='linked%20text'">Run link</a><script>window.never = true</script>`;
      const lesson = { title: 'Own', quiz: [], sections: [{ id: 's1', label: 'Own', content }] };
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'own.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(lesson)) });
      await expect(page.locator('.breadcrumb')).toContainText('Own');
      await page.keyboard.press('Escape');
      const shown = page.locator('.lesson-content');
      await expect(shown.locator('.mine')).toHaveCSS('color', 'rgb(1, 2, 3)');
      await shown.getByRole('textbox', { name: 'Number' }).fill('21');
      await shown.getByRole('button', { name: 'Double' }).click();
      await expect(shown.locator('#out')).toHaveText('twice 42');
      await shown.getByRole('link', { name: 'Run link' }).click();
      await expect(shown.locator('#out')).toHaveText('linked text');
      await expect(shown.locator('canvas#own')).toBeAttached();
      // A script tag written into the HTML did not run in v4.9.22 either (innerHTML).
      expect(await page.evaluate(() => (window as unknown as { never?: boolean }).never)).toBeUndefined();
    });

    test('a lesson may use the web: a picture, fetched data and an embedded page (ADR-0038)', async ({ page }) => {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      await page.route('https://web.example.test/**', (route) => {
        const url = route.request().url();
        if (url.endsWith('.png')) return route.fulfill({ status: 200, contentType: 'image/png', body: png });
        if (url.endsWith('.html')) return route.fulfill({ status: 200, contentType: 'text/html', body: '<p id="inside">embedded page</p>' });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"n":7}' });
      });
      await openApp(page, target);
      await openNavigation(page);
      const content = `<h2>Web</h2><img id="pic" alt="Remote" src="https://web.example.test/pic.png"><p id="out">waiting</p>
<button type="button" onclick="fetch('https://web.example.test/data.json').then(r => r.json()).then(d => { document.getElementById('out').textContent = 'got ' + d.n; })">Load</button>
<iframe title="Embedded" src="https://web.example.test/page.html" width="200" height="60"></iframe>`;
      const lesson = { title: 'Web', quiz: [], sections: [{ id: 's1', label: 'Web', content }] };
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'web.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(lesson)) });
      await expect(page.locator('.breadcrumb')).toContainText('Web');
      await page.keyboard.press('Escape');
      const shown = page.locator('.lesson-content');
      await expect.poll(() => shown.locator('#pic').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);
      await shown.getByRole('button', { name: 'Load' }).click();
      await expect(shown.locator('#out')).toHaveText('got 7');
      await expect(shown.frameLocator('iframe[title="Embedded"]').locator('#inside')).toHaveText('embedded page');
    });

    test('a chart type beyond lines and bars is drawn', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      const plot = `(L, el) => Plotly.newPlot(el, [{ type: 'heatmap', z: [[1, 2], [3, 4]] }], L)`;
      const lesson = { title: 'Heat', quiz: [], plots: { h: plot }, sections: [{ id: 's1', label: 'Heat', content: '<div class="plot" data-plot="h"></div>' }] };
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'heat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(lesson)) });
      await expect(page.locator('.breadcrumb')).toContainText('Heat');
      await expect(page.locator('.lesson-content .heatmaplayer image')).toHaveCount(1);
    });

    test('an exploration formula runs as JavaScript, with the page storage', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      const reach = `(x,p) => { localStorage.getItem('any'); return document.title ? p.k : 0; }`;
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
    });

    test('a chart that handles its own click redraws and writes under it (ADR-0038)', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      const plot = `(L, el) => {
        const note = document.createElement('p'); el.parentNode.appendChild(note);
        Plotly.newPlot(el, [{ x: [1, 2, 3], y: [1, 2, 3], mode: 'markers', marker: { size: 24 } }], L).then(() => {
          el.on('plotly_click', (event) => {
            const point = event.points[0];
            note.textContent = 'Picked ' + point.x + ' of ' + point.data.x.length;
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
    });
  });
}
