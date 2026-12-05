import { expect, openApp, test } from './support/fixtures';

// One baseline per project, of the default screen (Demo / Introduction: no renderers,
// so it is deterministic). Baselines are made only in the CI container: see docs/testing/e2e.md.
test('main screen matches the baseline (T1)', async ({ page }) => {
  await openApp(page, 'T1');
  await page.evaluate(() => document.fonts.ready);

  await expect(page).toHaveScreenshot('main.png', { fullPage: false });
});
