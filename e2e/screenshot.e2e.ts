import { expect, openApp, test } from './support/fixtures';

// One baseline per project, of the default screen (Demo / Overview: text and KaTeX
// only, so it is deterministic once the math is typeset). Baselines are made only in the CI container: see docs/testing/e2e.md.
test('main screen matches the baseline (T1)', async ({ page }) => {
  await openApp(page, 'T1');
  await expect(page.locator('.lesson-content .katex').first()).toBeVisible();
  // The sidebar's lesson buttons load after the first paint (on a phone the drawer hides them).
  await expect(page.locator('.lesson-files button').first()).toBeAttached();
  await page.evaluate(() => document.fonts.ready);

  await expect(page).toHaveScreenshot('main.png', { fullPage: false });
});
