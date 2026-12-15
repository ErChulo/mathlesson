import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

// A student copy: the rule of passing is told first, and passing opens the mastery page.
const lesson = {
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'Two short parts',
  lessonKey: 'two_parts',
  sections: [
    { id: 'a', label: 'First part', content: '<h2>Read this</h2><p>One plus one is two.</p>' },
    { id: 'b', label: 'Second part', content: '<h2>And this</h2><p>Two plus two is four.</p>' },
  ],
  quiz: [{ type: 'tf', stem: '1 + 1 = 2', answer: true }],
};

for (const target of targetIds) {
  test(`student copy ${target}: told how to pass, then shown the mastery page`, async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    await openApp(page, target);
    await openNavigation(page);
    await page.getByLabel('Lesson files to import').setInputFiles({ name: 'two.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(lesson)) });
    await expect(page.getByRole('heading', { name: 'Read this' })).toBeVisible();
    await openNavigation(page);
    await page.getByRole('button', { name: 'Advanced panels' }).click();
    await openNavigation(page);
    await page.getByRole('button', { name: 'Print and Exports' }).click();
    const download = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: 'Download student copy' }).click();
    const path = testInfo.outputPath('student.html');
    await (await download).saveAs(path);
    await writeFile(path, await readFile(path));
    await page.goto(pathToFileURL(path).href);

    await expect(page.getByText(/To pass this lesson/)).toBeVisible();
    await page.getByRole('button', { name: 'Mark as done' }).click();
    await openNavigation(page);
    await page.getByRole('button', { name: /^Second part/ }).click();
    await expect(page.getByRole('heading', { name: 'And this' })).toBeVisible();
    await page.getByRole('button', { name: 'Mark as done' }).click();
    await expect(page.getByText('All sections done. Pass the quiz to finish.')).toBeVisible();

    await openNavigation(page);
    await page.getByRole('button', { name: 'Quiz', exact: true }).click();
    await page.getByRole('radio', { name: 'True' }).check();
    await page.getByRole('button', { name: 'Submit quiz' }).click();
    const mastery = page.getByRole('dialog', { name: /mastered the material/ });
    await expect(mastery).toBeVisible();
    await expect(mastery).toContainText('Quiz 100% · 2 of 2 sections');
    // On a phone held sideways the page opens at its top: the seal is whole.
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: 700, height: 360 });
    // Polled: the seal is still coming down when the page has only just opened.
    await expect
      .poll(async () => (await mastery.getByTestId('seal').boundingBox())!.y - (await mastery.boundingBox())!.y)
      .toBeGreaterThanOrEqual(0);
    expect((await mastery.getByRole('button', { name: 'Back to the lesson' }).boundingBox())!.y).toBeLessThan(360);
    await page.setViewportSize(size);

    await page.keyboard.press('Escape');
    await expect(mastery).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: 'View your result' })).toBeVisible();
    await expect(mastery).toHaveCount(0);

    // Passing from a section, where the page and the notes lie side by side: it is still centred.
    await openNavigation(page);
    await page.getByRole('button', { name: /^Second part/ }).click();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await page.getByRole('button', { name: 'Mark as done' }).click();
    await expect(mastery).toBeVisible();
    await expect
      .poll(async () => {
        const box = (await mastery.boundingBox())!;
        return Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2);
      })
      .toBeLessThan(20);
  });
}
