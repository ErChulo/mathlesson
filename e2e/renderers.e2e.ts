import { hexToRgb, readToken } from './support/colors';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';
import type { Page } from '@playwright/test';

async function openSection(page: Page, name: string) {
  await openNavigation(page);
  await page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button', { name, exact: true }).click();
}

for (const target of targetIds) {
  test.describe(`renderers ${target}`, () => {
    test('U2: every Mermaid node label fits inside its node shape', async ({ page }) => {
      await openApp(page, target);
      await openSection(page, 'Renderers');
      await expect(page.locator('.mermaid-block svg g.node').first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const nodes = await page.locator('.mermaid-block svg g.node').evaluateAll((elements) =>
        elements.map((node) => {
          const shape = node.querySelector<SVGGraphicsElement>('rect, polygon, circle, ellipse, path');
          const label = node.querySelector<SVGGraphicsElement>('text');
          return { label: label?.textContent ?? '', labelWidth: label?.getBBox().width ?? 0, shapeWidth: shape?.getBBox().width ?? 0 };
        }),
      );

      expect(nodes.length).toBeGreaterThan(0);
      expect(nodes.filter((node) => !node.label || node.labelWidth > node.shapeWidth), 'labels wider than their node').toEqual([]);
    });

    test('U3: the Plotly title is inside the plot and the grid uses the border token', async ({ page }) => {
      await openApp(page, target);
      await openSection(page, 'Plotly');
      const plot = page.locator('.plotly-block .main-svg').first();
      await expect(plot).toBeVisible();
      await expect(page.locator('.plotly-block .gtitle')).toHaveCount(1);

      const geometry = await page.locator('.plotly-block').evaluate((block) => {
        const svg = block.querySelector('.main-svg')!.getBoundingClientRect();
        const title = block.querySelector('.gtitle')!.getBoundingClientRect();
        return { svgTop: svg.top, titleTop: title.top };
      });
      expect(geometry.titleTop).toBeGreaterThanOrEqual(geometry.svgTop);

      const border = hexToRgb(await readToken(page, '--color-border'));
      const grid = await page.locator('.plotly-block path.xgrid, .plotly-block path.ygrid').evaluateAll((paths) =>
        [...new Set(paths.map((path) => getComputedStyle(path).stroke))],
      );
      expect(grid.length).toBeGreaterThan(0);
      expect(grid).toEqual([border]);
    });

    test('3a: Plotly text takes the text token in dark, and again after a toggle to light', async ({ page }) => {
      await openApp(page, target);
      await openSection(page, 'Plotly');
      const title = page.locator('.plotly-block .gtitle');
      await expect(title).toHaveCount(1);

      const dark = hexToRgb(await readToken(page, '--color-text'));
      await expect.poll(() => title.evaluate((node) => getComputedStyle(node).fill)).toBe(dark);

      await page.getByRole('button', { name: 'Dark theme' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      const light = hexToRgb(await readToken(page, '--color-text'));
      expect(light).not.toBe(dark);
      await expect.poll(() => title.evaluate((node) => getComputedStyle(node).fill)).toBe(light);
    });

    test('N1: every renderer container has paint containment', async ({ page }) => {
      await openApp(page, target);
      const blocks = ['.katex-block', '.mermaid-block', '.svg-block', '.media-block', '.plotly-block'];
      const seen = new Map<string, string>();
      for (const section of ['Renderers', 'Plotly']) {
        await openSection(page, section);
        await expect(page.locator('[data-renderer-adapter]').first()).toBeAttached();
        for (const selector of blocks) {
          const block = page.locator(selector).first();
          if (await block.count()) seen.set(selector, await block.evaluate((element) => getComputedStyle(element).contain));
        }
      }
      expect([...seen.keys()].sort()).toEqual([...blocks].sort());
      for (const [selector, contain] of seen) expect(contain, selector).toMatch(/\bpaint\b|\bcontent\b|\bstrict\b/);
    });
  });
}
