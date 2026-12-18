import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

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
