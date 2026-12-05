import { expect, isNetwork, openApp, openNavigation, targetIds, test } from './support/fixtures';

for (const target of targetIds) {
  test.describe(`smoke ${target}`, () => {
    test('the app mounts on the default screen', async ({ page }) => {
      await openApp(page, target);

      await expect(page.getByRole('heading', { level: 1, name: 'Framework Demo shell' })).toBeVisible();
      await expect(page.locator('.breadcrumb')).toContainText('Introduction');
    });

    test('section switch and lesson switch', async ({ page }) => {
      await openApp(page, target);

      await openNavigation(page);
      await page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button', { name: 'Quiz' }).click();
      await expect(page.locator('.breadcrumb')).toContainText('Quiz');

      await openNavigation(page);
      await page.locator('#lesson-select').selectOption('audit');
      await expect(page.locator('.breadcrumb')).toContainText('Phase 0 Audit');
      await expect(page.getByRole('heading', { level: 1, name: 'Phase 0 audit placeholder' })).toBeVisible();

      // B1 in a real browser: the Demo lesson remembers its section.
      await openNavigation(page);
      await page.locator('#lesson-select').selectOption('demo');
      await expect(page.locator('.breadcrumb')).toContainText('Quiz');
    });

    test('theme toggle switches and persists', async ({ page }) => {
      await openApp(page, target);
      const html = page.locator('html');
      await expect(html).toHaveAttribute('data-theme', 'dark');

      const toggle = page.getByRole('button', { name: 'Dark theme' });
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await toggle.click();
      await expect(html).toHaveAttribute('data-theme', 'light');
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(html).toHaveAttribute('data-theme', 'light');
    });

    if (target === 'T2') {
      test('N6: T2 from file:// makes 0 network requests during the smoke flow', async ({ page, guard }) => {
        await openApp(page, target);
        // G7b: the third-party notices travel inside the file, inert and unrendered.
        const notices = page.locator('template#third-party-notices');
        await expect(notices).toBeHidden();
        expect(await notices.evaluate((node: HTMLTemplateElement) => node.content.textContent)).toContain('THIRD-PARTY NOTICES');
        await openNavigation(page);
        await page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button', { name: 'Renderers' }).click();
        await expect(page.locator('.katex').first()).toBeVisible();
        await expect(page.locator('.mermaid-block svg').first()).toBeVisible();
        await openNavigation(page);
        await page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button', { name: 'Plotly' }).click();
        await expect(page.locator('.main-svg').first()).toBeVisible();
        await page.getByRole('button', { name: 'Dark theme' }).click();
        await page.waitForTimeout(500);

        expect(guard.requests.length, 'the page loaded at least its own file').toBeGreaterThan(0);
        expect(guard.requests.filter((url) => isNetwork(url))).toEqual([]);
      });
    }
  });
}
