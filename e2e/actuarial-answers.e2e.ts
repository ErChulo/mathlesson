import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

// A student answers in actuarial notation (ADR-0040): the keyboard has an Actuarial tab, the entry is drawn
// as notation beneath the field, and it is graded as a symbol. Both delivery targets, under the CSP.
const answer = '<act-px x="x" t="5"></act-px>';
const esc = (markup: string) => markup.replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const roofAnswer = '<act-ax x="\\overanglebracket{\\firsttop{x}y}"></act-ax>';
const ROOF_LESSON = {
  title: 'Joint',
  sections: [
    {
      id: 's1',
      label: '§1 Joint',
      content: `<h2>Joint</h2>
<div class="exercise-widget" data-type="math" data-notation="ian" data-answer="${esc(roofAnswer)}">
  <div class="exercise-prompt">Write the insurance on the joint status xy, with precedence 1 over x.</div>
</div>`,
    },
  ],
  quiz: [],
};

const LESSON = {
  title: 'Survival',
  sections: [
    {
      id: 's1',
      label: '§1 Survival',
      content: `<h2>Survival</h2>
<div class="exercise-widget" data-type="math" data-notation="ian" data-answer="${answer.replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')}" data-hint="Duration at the lower left.">
  <div class="exercise-prompt">Write the probability that (x) survives 5 years.</div>
</div>
<div class="exercise-widget" data-type="math" data-answer="2">
  <div class="exercise-prompt">Plain: 1+1</div>
</div>`,
    },
  ],
  quiz: [],
};

for (const target of targetIds) {
  test.describe(`actuarial answers ${target}`, () => {
    test('the Actuarial tab builds a symbol, which is drawn and graded as one', async ({ page }) => {
      const violations: string[] = [];
      page.on('console', (message) => {
        if (/content security policy|refused to/i.test(message.text())) violations.push(message.text());
      });
      await openApp(page, target);
      await openNavigation(page);
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'survival.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LESSON)) });
      await expect(page.locator('.breadcrumb')).toContainText('Survival');
      await page.keyboard.press('Escape');

      const exercise = page.locator('.exercise-widget').first();
      const field = exercise.locator('math-field');
      await expect(field).toBeVisible();
      await expect(exercise.getByText('Your answer will be drawn here as notation.')).toBeVisible();

      await field.click();
      const keyboard = page.locator('.ML__keyboard.is-visible');
      await expect(keyboard).toHaveCount(1);
      await expect(field).toBeFocused();
      // The tab is there, and is the first one.
      await expect(keyboard.locator('[data-keycap-value="p_{#?}"]')).toBeVisible();
      // A key is named in words for a screen reader, not by its TeX.
      await expect(keyboard.locator('[data-keycap-value="p_{#?}"]')).toHaveAttribute('aria-label', 'p: survival probability');

      const latex = () => field.evaluate((el) => (el as unknown as { getValue(format: string): string }).getValue('latex'));
      // Lower-left key, then the number, then p, then the status.
      await keyboard.locator('[data-keycap-value="{}_{#?}"]').click();
      await page.keyboard.type('5', { delay: 50 });
      await page.keyboard.press('ArrowRight');
      await page.keyboard.type('p', { delay: 50 });
      await keyboard.locator('[data-keycap-value="_{#?}"]').click();
      await page.keyboard.type('x', { delay: 50 });
      await expect.poll(latex).toContain('p');

      // Drawn as notation by the owner's component, named for a screen reader.
      const drawn = exercise.getByRole('img', { name: 'Your answer as notation' });
      await expect(drawn).toBeVisible();
      const symbol = drawn.locator('act-symb');
      await expect(symbol).toHaveAttribute('principal', 'p');
      await expect.poll(() => symbol.evaluate((node) => node.shadowRoot?.children.length ?? 0)).toBeGreaterThan(0);

      await exercise.getByRole('button', { name: 'Check' }).click();
      await expect(exercise.locator('.exercise-result')).toHaveText('✓ Correct!');
      expect(violations).toEqual([]);
    });

    test('an ordinary math exercise has no actuarial tab and no preview', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'survival.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LESSON)) });
      await expect(page.locator('.breadcrumb')).toContainText('Survival');
      await page.keyboard.press('Escape');

      const plain = page.locator('.exercise-widget').nth(1);
      await plain.locator('math-field').click();
      const keyboard = page.locator('.ML__keyboard.is-visible');
      await expect(keyboard).toHaveCount(1);
      await expect(keyboard.locator('[data-keycap-value="p_{#?}"]')).toHaveCount(0);
      await expect(plain.locator('.ian-answer-preview')).toHaveCount(0);
    });

    // ADR-0041: the Status tab puts a roof over a joint status, and a precedence number over one life.
    test('the Status tab builds a roof with a precedence mark, drawn and graded', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByLabel('Lesson files to import').setInputFiles({ name: 'joint.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(ROOF_LESSON)) });
      await expect(page.locator('.breadcrumb')).toContainText('Joint');
      await page.keyboard.press('Escape');

      const exercise = page.locator('.exercise-widget').first();
      const field = exercise.locator('math-field');
      await field.click();
      const keyboard = page.locator('.ML__keyboard.is-visible');
      await expect(field).toBeFocused();
      const latex = () => field.evaluate((el) => (el as unknown as { getValue(format: string): string }).getValue('latex'));

      // A backslash in an attribute selector is an escape: it is doubled.
      const cap = (value: string) => keyboard.locator(`[data-keycap-value="${value.replaceAll('\\', '\\\\')}"]`);
      await cap('A_{#?}').click();
      await keyboard.locator('.layer-switch[data-tooltip="Roof and precedence"]:visible').first().click();
      await cap('\\overgroup{#@}').click();
      // The precedence key wraps what is selected: type x, select it, and put 1 over it.
      await page.keyboard.type('x', { delay: 50 });
      await page.keyboard.press('Shift+ArrowLeft');
      await cap('\\overset{1}{#@}').click();
      await page.keyboard.type('y', { delay: 50 });
      await expect.poll(latex).toContain('\\overgroup');
      await expect.poll(latex).toContain('\\overset{1}{x}');

      const symbol = exercise.getByRole('img', { name: 'Your answer as notation' }).locator('act-symb');
      await expect(symbol).toHaveAttribute('lr', '\\overanglebracket{\\nthtop{1}{x}y}');
      await expect.poll(() => symbol.evaluate((node) => node.shadowRoot?.querySelector('.err') === null && (node.shadowRoot?.children.length ?? 0) > 0)).toBe(true);

      await exercise.getByRole('button', { name: 'Check' }).click();
      await expect(exercise.locator('.exercise-result')).toHaveText('✓ Correct!');
    });
  });
}
