import { expect, openApp, targetIds, test } from './support/fixtures';
import type { Page } from '@playwright/test';

// The notes page slides over the lesson (ADR-0034): covering it must never rewrap it, and on a
// narrow screen the notes are a sheet pulled up from the bottom.
/** The size of the title and the first callout: either changes if the lesson rewraps. */
const lines = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.lesson-content h1, .lesson-content .callout')]
      .slice(0, 2)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return [rect.x, rect.width, rect.height].map(Math.round).join();
      })
      .join(';'),
  );

for (const target of targetIds) {
  test(`notes page ${target}: it covers the lesson without moving it, and keeps the note`, async ({ page }) => {
    await openApp(page, target);
    const edge = page.locator('.sheet-edge');
    const note = page.getByRole('textbox', { name: 'My notes' });
    await expect(edge).toBeVisible();
    // Measure a finished page: the math is typeset after the first paint.
    await expect(page.locator('.lesson-content .katex').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const before = await lines(page);

    if ((await edge.getAttribute('aria-orientation')) === 'vertical') {
      const narrow = (await note.boundingBox())!.width;
      const box = (await edge.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + 200);
      await page.mouse.down();
      await page.mouse.move(box.x - 200, box.y + 200, { steps: 5 });
      await page.mouse.up();
      expect((await note.boundingBox())!.width).toBeGreaterThan(narrow + 100);
      expect(await lines(page)).toBe(before);

      await edge.press('Home');
      await page.getByRole('button', { name: 'Show lesson' }).click();
      await edge.press('End');
      await page.reload();
      await expect(page.getByRole('button', { name: 'Show notes' })).toBeVisible();
      await page.getByRole('button', { name: 'Show notes' }).click();
    } else {
      const height = async () => (await page.locator('.notes-sheet').boundingBox())!.height;
      const closed = await height();
      await edge.click();
      await expect.poll(height).toBeGreaterThan(closed + 100);
      expect(await lines(page)).toBe(before);
    }

    await note.fill('kept across a reload');
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'My notes' })).toHaveValue('kept across a reload');
  });
}
