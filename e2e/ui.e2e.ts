import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';
import type { Page, TestInfo } from '@playwright/test';

// Gate G5: U4–U9 and reduced motion, in a real browser. Mobile = viewport at or below the
// 780px breakpoint (src/design/breakpoints.ts).
const isMobile = (testInfo: TestInfo) => (testInfo.project.use.viewport?.width ?? 0) <= 780;

const drawer = (page: Page) => page.getByRole('complementary', { name: 'Lesson navigation' });
const menuButton = (page: Page) => page.getByRole('button', { name: 'Open navigation menu' });
const focusIsIn = (page: Page, selector: string) =>
  page.evaluate((css) => Boolean(document.activeElement?.closest(css)), selector);

for (const target of targetIds) {
  test.describe(`ui ${target}`, () => {
    test('U6: with no stored choice the theme follows prefers-color-scheme', async ({ page }) => {
      await openApp(page, target);
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

      await page.emulateMedia({ colorScheme: 'light' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    });

    test('U7: theme and wide content are toggles with aria-pressed; sidebar mode is a pressed group', async ({ page }, testInfo) => {
      await openApp(page, target);
      const theme = page.getByRole('button', { name: 'Dark theme' });
      await expect(theme).toHaveAttribute('aria-pressed', 'true');
      await theme.click();
      await expect(theme).toHaveAttribute('aria-pressed', 'false');

      test.skip(isMobile(testInfo), 'Layout controls are hidden on mobile (U4).');
      await page.getByRole('button', { name: 'View', exact: true }).click();
      const wide = page.getByRole('button', { name: 'Wide content' });
      await expect(wide).toHaveAttribute('aria-pressed', 'false');
      await wide.click();
      await expect(wide).toHaveAttribute('aria-pressed', 'true');

      const sidebar = page.getByRole('group', { name: 'Sidebar' });
      await sidebar.getByRole('button', { name: 'Collapsed' }).click();
      await expect(sidebar.getByRole('button', { name: 'Collapsed' })).toHaveAttribute('aria-pressed', 'true');
      await expect(sidebar.getByRole('button', { name: 'Expanded' })).toHaveAttribute('aria-pressed', 'false');
    });

    test('U8: a favicon is declared, and loading the app gets no 4xx or 5xx response', async ({ page }) => {
      const failed: string[] = [];
      page.on('response', (response) => {
        if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
      });
      await openApp(page, target);
      await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', /^data:image\/svg\+xml,/);
      await page.waitForLoadState('networkidle');
      expect(failed).toEqual([]);
    });

    test('U9: the panel heading is one line on desktop', async ({ page }, testInfo) => {
      test.skip(isMobile(testInfo), 'Desktop only.');
      await openApp(page, target);
      const lines = await page.getByRole('heading', { level: 1 }).evaluate((heading) => {
        const style = getComputedStyle(heading);
        return heading.getBoundingClientRect().height / parseFloat(style.lineHeight);
      });
      expect(lines).toBeLessThan(1.5);
    });

    test('U4: the mobile header is one row and has no control without effect on mobile', async ({ page }, testInfo) => {
      test.skip(!isMobile(testInfo), 'Mobile only.');
      await openApp(page, target);
      const header = page.getByRole('banner');
      const box = await header.boundingBox();
      expect(box!.height, 'header height (was about 250px)').toBeLessThanOrEqual(96);

      const crumb = await page.locator('.breadcrumb').boundingBox();
      const theme = await page.getByRole('button', { name: 'Dark theme' }).boundingBox();
      expect(theme!.y, 'theme toggle on the same row as the breadcrumb').toBeLessThan(crumb!.y + crumb!.height);
      expect(crumb!.y).toBeLessThan(theme!.y + theme!.height);

      await expect(page.getByRole('group', { name: 'Sidebar' })).toBeHidden();
      await expect(page.getByRole('button', { name: 'Wide content' })).toBeHidden();
    });

    test('U5: the drawer takes focus, keeps it, and gives it back', async ({ page }, testInfo) => {
      test.skip(!isMobile(testInfo), 'Mobile only.');
      await openApp(page, target);

      await menuButton(page).click();
      await expect(drawer(page)).toBeFocused();
      await expect(page.getByRole('main')).toHaveAttribute('inert', '');

      const stops = await drawer(page).locator('button, select').count();
      for (let index = 0; index < stops + 2; index += 1) {
        await page.keyboard.press('Tab');
        expect(await focusIsIn(page, 'aside.sidebar'), `Tab ${index + 1} stays in the drawer`).toBe(true);
      }
      for (let index = 0; index < 2; index += 1) {
        await page.keyboard.press('Shift+Tab');
        expect(await focusIsIn(page, 'aside.sidebar'), `Shift+Tab ${index + 1} stays in the drawer`).toBe(true);
      }

      await page.keyboard.press('Escape');
      await expect(menuButton(page)).toBeFocused();
      await expect(page.getByRole('main')).not.toHaveAttribute('inert');
    });

    test('U5: the closed drawer has no tab stops', async ({ page }, testInfo) => {
      test.skip(!isMobile(testInfo), 'Mobile only.');
      await openApp(page, target);
      await menuButton(page).focus();

      for (let index = 0; index < 12; index += 1) {
        await page.keyboard.press('Tab');
        expect(await focusIsIn(page, 'aside.sidebar'), `Tab ${index + 1} does not enter the closed drawer`).toBe(false);
      }
    });

    test('reduced motion: the drawer transition is 0s with prefers-reduced-motion, and animated without it', async ({ page }, testInfo) => {
      test.skip(!isMobile(testInfo), 'The drawer transition exists on mobile only.');
      const duration = () => page.locator('aside.sidebar').evaluate((element) => getComputedStyle(element).transitionDuration);

      await openApp(page, target);
      expect((await duration()).split(',').some((value) => parseFloat(value) > 0)).toBe(true);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect((await duration()).split(',').every((value) => parseFloat(value) === 0)).toBe(true);
    });
  });
}

for (const target of targetIds) {
  test(`${target}: the table of contents stays inside its card, at any width`, async ({ page }) => {
    await openApp(page, target);
    await page.getByRole('button', { name: 'Mark as done' }).click();
    await page.getByText('My notes', { exact: true }).click();
    await page.getByRole('textbox', { name: 'My notes' }).fill('note');
    await openNavigation(page);
    await page.getByRole('button', { name: 'Table of contents' }).click();
    const list = page.getByRole('list', { name: /^Sections in/ });
    await expect(list).toBeVisible();
    const overflow = await list.evaluate((element) => {
      const card = element.closest('.panel-card')!.getBoundingClientRect();
      return Math.max(...[...element.querySelectorAll('button, .toc-status')].map((child) => child.getBoundingClientRect().right - card.right));
    });
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
