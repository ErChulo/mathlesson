import type { Page } from '@playwright/test';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

/** Replaces the whole source, as a paste would. */
async function writeSource(page: Page, text: string) {
  await page.locator('.CodeMirror').first().evaluate((el, value) => (el as unknown as { CodeMirror: { setValue(v: string): void } }).CodeMirror.setValue(value), text);
}

for (const target of targetIds) {
  test(`editor ${target}: a lesson written here is shown, and survives a reload`, async ({ page }) => {
    await openApp(page, target);
    await openNavigation(page);
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await openNavigation(page);
    await page.getByRole('button', { name: 'Lesson editor' }).click();
    await page.getByRole('button', { name: 'New lesson' }).click();
    await page.getByLabel('Lesson title').fill('Made on this device');
    await writeSource(page, '<h2>My heading</h2><p>\\(a^2+b^2\\)</p>');
    await expect(page.getByRole('region', { name: 'Section preview' }).locator('.katex').first()).toBeVisible();

    await page.getByRole('button', { name: 'Save and preview' }).click();
    await expect(page.getByRole('heading', { name: 'My heading' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'My heading' })).toBeVisible();
  });
}

test('a two-column grid puts its cells side by side on a wide screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'cells stack on a phone');
  await openApp(page, targetIds[0]);
  await openNavigation(page);
  await page.getByRole('button', { name: 'Advanced panels' }).click();
  await openNavigation(page);
  await page.getByRole('button', { name: 'Lesson editor' }).click();
  await page.getByRole('button', { name: 'New lesson' }).click();
  await writeSource(page, '');
  await page.getByRole('combobox', { name: /^Insert/ }).selectOption('grid-2');
  await page.getByRole('button', { name: 'Insert block' }).click();

  const cells = page.getByRole('region', { name: 'Section preview' }).locator('.ml-grid-cell');
  await expect(cells).toHaveCount(2);
  const [first, second] = await Promise.all([cells.nth(0).boundingBox(), cells.nth(1).boundingBox()]);
  expect(second!.x).toBeGreaterThan(first!.x + first!.width - 1);
  expect(Math.abs(second!.y - first!.y)).toBeLessThan(2);
});

test('the source editor is CodeMirror, dark, with numbered lines that wrap', async ({ page }) => {
  await openApp(page, targetIds[0]);
  await openNavigation(page);
  await page.getByRole('button', { name: 'Advanced panels' }).click();
  await openNavigation(page);
  await page.getByRole('button', { name: 'Lesson editor' }).click();
  await page.getByRole('button', { name: 'New lesson' }).click();
  await writeSource(page, `<p class="long">${'words that wrap $x^2$ '.repeat(60)}</p>`);
  const box = page.locator('.CodeMirror').first();
  await expect(box).toHaveClass(/cm-s-material-darker/);
  await expect(box.locator('.CodeMirror-code .CodeMirror-linenumber').first()).toHaveText('1');
  await expect(box.locator('.cm-tag').first()).toBeVisible();
  const overflow = await box.locator('.CodeMirror-scroll').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
