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
