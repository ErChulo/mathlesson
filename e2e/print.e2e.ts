import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

for (const target of targetIds) {
  test(`print ${target}: every section, no app chrome, each on its own page`, async ({ page, isMobile, browserName }, testInfo) => {
    test.skip(isMobile, 'PDF output is checked at desktop size');
    await openApp(page, target);
    await openNavigation(page);
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await openNavigation(page);
    await page.getByRole('button', { name: 'Print and Exports' }).click();
    await page.getByRole('button', { name: 'Prepare print view' }).click();
    const view = page.getByRole('region', { name: 'Print view' });
    // Every renderer of the demo lesson has drawn.
    await expect(view.locator('.js-plotly-plot').first()).toBeVisible();
    await expect(view.locator('.mermaid-wrap svg, .mermaid-block svg').first()).toBeVisible();
    await expect(view.locator('.jxgbox svg').first()).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.sidebar')).toBeHidden();
    await expect(page.locator('.topbar')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Close print view' })).toBeHidden();
    const tooWide = await view.evaluate((root) => {
      const limit = root.getBoundingClientRect().right + 1;
      return [...root.querySelectorAll('.js-plotly-plot, .jxgbox, .mermaid-wrap svg, table')].filter((part) => part.getBoundingClientRect().right > limit).length;
    });
    expect(tooWide, 'visuals wider than the page').toBe(0);

    // Playwright makes PDFs in Chromium only.
    if (browserName !== 'chromium') return;
    const pdf = await page.pdf({ preferCSSPageSize: true });
    await testInfo.attach('lesson.pdf', { body: pdf, contentType: 'application/pdf' });
    // Five sections, each starting a page.
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)!.length).toBeGreaterThanOrEqual(5);
  });
}

// Ctrl+P prints the whole lesson (v4.9.22), with every chart and diagram drawn first.
for (const target of targetIds) {
  test(`Ctrl+P ${target}: the dialog opens once, on the whole lesson, drawn`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'There is no Ctrl+P on a phone');
    await openApp(page, target);
    await page.evaluate(() => {
      const seen: unknown[] = [];
      Object.assign(window, { seen });
      window.print = () => {
        const view = document.querySelector('.print-view')!;
        seen.push({
          width: view.getBoundingClientRect().width,
          sections: view.querySelectorAll('.print-section').length,
          charts: view.querySelectorAll('.js-plotly-plot').length,
          diagrams: view.querySelectorAll('.mermaid-block svg').length,
          boards: view.querySelectorAll('.jxgbox svg').length,
          empty: view.querySelectorAll('.plotly-frame:empty, .jxgbox:empty, .mermaid-block > [role="group"]:empty').length,
        });
      };
    });
    await expect(async () => {
      await page.keyboard.press('Control+p');
      await expect(page.locator('.print-view')).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect.poll(() => page.evaluate(() => (window as unknown as { seen: unknown[] }).seen.length), { timeout: 30_000 }).toBe(1);
    const [printed] = await page.evaluate(() => (window as unknown as { seen: Record<string, number>[] }).seen);
    expect(printed.sections).toBe(5);
    // Drawn at the width of the paper (7in), not of one page of the notebook.
    expect(printed.width).toBeGreaterThan(660);
    expect(printed.charts).toBeGreaterThan(0);
    expect(printed.diagrams).toBeGreaterThan(0);
    expect(printed.boards).toBeGreaterThan(0);
    expect(printed.empty).toBe(0);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(page.locator('.print-view')).toHaveCount(0);
  });
}
