import type { Page } from '@playwright/test';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

async function newLesson(page: Page, source: string, cursorAt: number) {
  await page.getByRole('button', { name: 'Advanced panels' }).click();
  await openNavigation(page);
  await page.getByRole('button', { name: 'Lesson editor' }).click();
  await page.getByRole('button', { name: 'New lesson' }).click();
  await page.locator('.CodeMirror').first().evaluate((el, [value, at]) => {
    const cm = (el as unknown as { CodeMirror: { setValue(v: string): void; setCursor(p: unknown): void; posFromIndex(i: number): unknown } }).CodeMirror;
    cm.setValue(value as string);
    cm.setCursor(cm.posFromIndex(at as number));
  }, [source, cursorAt]);
}


// The author's IAN components in a lesson (ADR-0039): drawn in both delivery targets, with no CSP violation.
const LESSON = {
  title: 'Annuities',
  sections: [
    {
      id: 's1',
      label: '§1 Notation',
      content: `<h2>Notation</h2>
<p id="short">An annuity-due <act-annuity x="x" n="n" due></act-annuity> and an insurance <act-ax x="x" n="n"></act-ax>.</p>
<p id="macro">Identity: <act-math>\\Ax{\\termxn} + \\Ax{\\pureendowxn} = \\Ax{\\endowxn}</act-math> with $y = 1$.</p>`,
    },
  ],
  quiz: [],
};

for (const target of targetIds) {
  test.describe(`IAN components ${target}`, () => {
    test('are drawn from the lesson HTML, under the CSP', async ({ page }) => {
      const violations: string[] = [];
      page.on('console', (message) => {
        if (/content security policy|refused to/i.test(message.text())) violations.push(message.text());
      });
      await openApp(page, target);
      await openNavigation(page);
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'annuities.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LESSON)) });
      await expect(page.locator('.breadcrumb')).toContainText('Notation');
      await page.keyboard.press('Escape');
      const content = page.locator('.lesson-content');

      for (const tag of ['act-annuity', 'act-ax', 'act-math']) {
        const element = content.locator(tag).first();
        await expect(element).toBeVisible();
        // Drawn by the element's shadow root, not left as its own text.
        await expect.poll(() => element.evaluate((node) => node.shadowRoot?.children.length ?? 0)).toBeGreaterThan(0);
        const box = await element.boundingBox();
        expect(box?.width ?? 0).toBeGreaterThan(5);
      }
      // KaTeX still sets the math outside the component.
      await expect(content.locator('#macro .katex')).toHaveCount(1);
      expect(violations).toEqual([]);
    });
  });
}

// The author's picker (A2): a symbol goes inside the sentence at the cursor of the real editor (CodeMirror).
for (const target of targetIds.slice(0, 1)) {
  test(`IAN picker ${target}: a symbol is put at the cursor and drawn in the preview`, async ({ page }) => {
    await openApp(page, target);
    await openNavigation(page);
    await newLesson(page, '<p>The  is paid.</p>', 7);
    await page.getByRole('combobox', { name: /^Insert/ }).selectOption('ian-symbol');
    await page.getByRole('combobox', { name: 'Symbol' }).selectOption('act-annuity');
    await expect(page.getByRole('group', { name: 'Preview' }).locator('act-annuity')).toBeVisible();
    await page.getByRole('button', { name: 'Insert symbol' }).click();

    const preview = page.getByRole('region', { name: 'Section preview' });
    await expect(preview.locator('p act-annuity')).toBeVisible();
    await expect(preview.locator('p')).toHaveText(/^The .+ is paid\.$/);
    const box = await preview.locator('act-annuity').boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(5);
  });
}
