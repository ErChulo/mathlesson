import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

for (const target of targetIds) {
  test(`student copy ${target}: a single file that works offline, without authoring tools`, async ({ page, guard }, testInfo) => {
    test.setTimeout(150_000);
    await openApp(page, target);
    await openNavigation(page);
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await openNavigation(page);
    await page.getByRole('button', { name: 'Print and Exports' }).click();
    const download = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: 'Download student copy' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^Framework_Demo\.v[\w.-]+\.html$/);

    const path = testInfo.outputPath('student.html');
    await file.saveAs(path);
    // The download folder has no other files: nothing can be loaded from beside it.
    await writeFile(path, await readFile(path));
    // The app prepares to print in the background; its requests are not the student copy's.
    await expect(page.locator('html[data-print-ready]')).toBeAttached({ timeout: 30_000 });
    const before = guard.requests.length;
    await page.goto(pathToFileURL(path).href);

    await expect(page.getByRole('heading', { level: 1, name: 'Framework Demo' })).toBeVisible();
    await openNavigation(page);
    await expect(page.getByRole('button', { name: 'Advanced panels' })).toHaveCount(0);
    await expect(page.getByLabel('Lesson', { exact: true })).toHaveCount(0);
    await expect(page.locator('.lesson-content math-field').first()).toBeAttached();
    await expect(page.locator('.lesson-content .js-plotly-plot').first()).toBeVisible();
    await expect(page.locator('.lesson-content .katex').first()).toBeVisible();
    await page.getByRole('button', { name: 'Quiz', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Framework Demo quiz' })).toBeVisible();
    expect(guard.requests.slice(before).filter((url) => !url.startsWith('data:') && !url.startsWith('blob:') && !url.endsWith('student.html'))).toEqual([]);
  });
}
