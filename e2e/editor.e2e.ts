import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

for (const target of targetIds) {
  test(`editor ${target}: a lesson written here is shown, and survives a reload`, async ({ page }) => {
    await openApp(page, target);
    await openNavigation(page);
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await openNavigation(page);
    await page.getByRole('button', { name: 'Lesson editor' }).click();
    await page.getByRole('button', { name: 'New lesson' }).click();
    await page.getByLabel('Lesson title').fill('Made on this device');
    await page.getByLabel('Content (HTML and LaTeX)').fill('<h2>My heading</h2><p>\\(a^2+b^2\\)</p>');
    await expect(page.getByRole('region', { name: 'Section preview' }).locator('.katex').first()).toBeVisible();

    await page.getByRole('button', { name: 'Save and preview' }).click();
    await expect(page.getByRole('heading', { name: 'My heading' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'My heading' })).toBeVisible();
  });
}
