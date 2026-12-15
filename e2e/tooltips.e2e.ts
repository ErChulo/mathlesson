import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';
import type { Page } from '@playwright/test';

// Every button says what it does when the pointer rests on it. Buttons that libraries draw
// (Plotly, MathLive, JSXGraph) are theirs.
const untipped = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, summary')]
      .filter((element) => element.checkVisibility() && !element.closest('.modebar, .jxgbox, math-field, .ML__keyboard'))
      .filter((element) => !element.dataset.tip)
      .map((element) => element.outerHTML.slice(0, 120)),
  );

for (const target of targetIds) {
  test(`tooltips ${target}: every button has one, a disabled one too, and it stays on screen`, async ({ page }) => {
    await openApp(page, target);
    const tip = page.getByRole('tooltip');
    const theme = page.getByRole('button', { name: 'Dark theme' });
    // The tooltips load after the first paint: move away and back until they are there.
    await expect(async () => {
      await page.mouse.move(0, 400);
      await theme.hover();
      await expect(tip).toContainText('light page', { timeout: 2000 });
    }).toPass();
    const box = (await tip.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await page.keyboard.press('Escape');
    await expect(tip).toHaveCount(0);

    // In the sidebar it goes beside the list, not over the next entry.
    if (page.viewportSize()!.width > 780) {
      const entry = page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button').first();
      await entry.hover();
      await expect(tip).toContainText('Read this section');
      const at = (await entry.boundingBox())!;
      expect((await tip.boundingBox())!.x).toBeGreaterThanOrEqual(at.x + at.width);
      await page.keyboard.press('Escape');
    }

    await openNavigation(page);
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    const panels = await page.getByRole('navigation', { name: 'Advanced panels' }).getByRole('button').allTextContents();
    for (const name of ['Table of contents', 'Quiz', ...panels]) {
      await openNavigation(page);
      await page.getByRole('button', { name, exact: true }).click();
      await expect(page.locator('.panel-card h1').first()).toBeVisible();
      expect(await untipped(page), name).toEqual([]);
    }

    await openNavigation(page);
    await page.getByRole('button', { name: 'Lesson editor' }).click();
    const remove = page.getByRole('button', { name: 'Delete lesson' });
    await expect(remove).toBeDisabled();
    await remove.hover();
    await expect(tip).toContainText('Delete the saved lesson');
  });
}
