import { pathToFileURL } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

for (const target of targetIds) {
  test(`slide deck ${target}: one offline file whose slides draw as they are shown`, async ({ page, guard, isMobile }, testInfo) => {
    test.setTimeout(150_000);
    await openApp(page, target);
    await openNavigation(page);
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await openNavigation(page);
    await page.getByRole('button', { name: 'Print and Exports' }).click();
    const download = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: 'Download slide deck' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('framework_demo.reveal.html');
    const path = testInfo.outputPath('slides.html');
    await file.saveAs(path);
    // The app prepares to print in the background; its requests are not the deck's.
    await expect(page.locator('html[data-print-ready]')).toBeAttached({ timeout: 30_000 });
    const before = guard.requests.length;
    await page.goto(pathToFileURL(path).href);

    const current = page.locator('.reveal .slides > section.present');
    await expect(current.getByRole('heading', { name: 'Framework Demo' })).toBeVisible();
    const total = await page.locator('.reveal .slides > section').count();
    // Readable: the text of a slide stands out from what is behind it.
    await page.keyboard.press('ArrowRight');
    await expect(current.getByRole('heading', { name: 'Callout Types' })).toBeVisible();
    // The slide fades in: text measured on the way reads fainter than it is.
    await expect(current).toHaveCSS('opacity', '1');
    const scan = await new AxeBuilder({ page }).include('.reveal .slides > section.present').withRules(['color-contrast']).analyze();
    expect(scan.violations.flatMap((violation) => violation.nodes.map((node) => node.failureSummary))).toEqual([]);
    expect(total).toBeGreaterThan(8);
    await expect(async () => {
      await page.keyboard.press('ArrowRight');
      await expect(current.locator('.js-plotly-plot')).toBeVisible({ timeout: 700 });
    }).toPass({ timeout: 60_000 });
    // The chart is drawn at the size of the slide, inside the window once the slide has moved in.
    const chart = current.locator('.js-plotly-plot');
    const width = page.viewportSize()!.width;
    await expect.poll(async () => {
      const box = (await chart.boundingBox())!;
      return box.x + box.width;
    }).toBeLessThanOrEqual(width + 1);
    expect((await chart.boundingBox())!.width).toBeGreaterThan(width / 3);
    await testInfo.attach(`slide-${isMobile ? 'phone' : 'desktop'}.png`, { body: await page.screenshot(), contentType: 'image/png' });

    for (let i = 0; i < total; i += 1) await page.keyboard.press('ArrowRight');
    // This lesson has layout risks, so the deck ends with them, after the quiz (v4.9.22).
    await expect(current.getByRole('heading', { name: 'Export Diagnostics' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(current.getByRole('heading', { name: 'Quiz' })).toBeVisible();
    await expect(current.getByRole('heading', { name: /Question \d/ })).toHaveCount(5);
    expect(guard.requests.slice(before).filter((url) => !url.startsWith('data:') && !url.startsWith('blob:') && !url.includes('slides.html'))).toEqual([]);
  });
}
