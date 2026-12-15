import { expect, openApp, targetIds, test } from './support/fixtures';

// The focus ring belongs to the keyboard: under the pointer a button only colors its border.
for (const target of targetIds) {
  test(`hover ${target}: a border color, and no focus ring`, async ({ page }) => {
    // A phone has no hover, and no View button.
    test.skip(page.viewportSize()!.width <= 780, 'no hover on a phone');
    await openApp(page, target);
    const button = page.getByRole('button', { name: 'View', exact: true });
    const style = () => button.evaluate((element) => ({ outline: getComputedStyle(element).outlineStyle, border: getComputedStyle(element).borderTopColor }));
    const resting = await style();

    await button.hover();
    const hovered = await style();
    expect(hovered.outline).toBe('none');
    expect(hovered.border).not.toBe(resting.border);

    await page.mouse.move(0, 400);
    await button.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    expect((await style()).outline).toBe('solid');
  });
}
