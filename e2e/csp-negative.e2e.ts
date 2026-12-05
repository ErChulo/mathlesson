import { expect, isNetwork, openApp, targetIds, test } from './support/fixtures';

// Positive controls for the listeners every other test relies on: if the policy is
// enforced and the listener works, each probe is blocked and reported exactly once.
for (const target of targetIds) {
  test(`CSP ${target}: an injected inline script is blocked and reported`, async ({ page, guard }) => {
    guard.expectViolations();
    await openApp(page, target);
    expect(await guard.violations()).toEqual([]);

    await page.evaluate(() => {
      const script = document.createElement('script');
      script.textContent = 'window.__cspProbe = 1';
      document.body.append(script);
    });
    await expect.poll(async () => (await guard.violations()).length).toBe(1);

    const [violation] = await guard.violations();
    expect(violation.directive).toBe('script-src-elem');
    expect(await page.evaluate(() => (window as unknown as { __cspProbe?: number }).__cspProbe)).toBeUndefined();
  });
}

test('CSP T2: fetch from file:// is blocked by connect-src and no http(s) request completes', async ({ page, guard }) => {
  guard.expectViolations();
  await openApp(page, 'T2');
  expect(await guard.violations()).toEqual([]);

  const outcome = await page.evaluate(async () => {
    try {
      await fetch('http://example.com/');
      return 'fetched';
    } catch (error) {
      return `blocked: ${String(error)}`;
    }
  });
  expect(outcome).toMatch(/^blocked/);
  await expect.poll(async () => (await guard.violations()).length).toBe(1);

  const [violation] = await guard.violations();
  expect(violation.directive).toBe('connect-src');
  expect(guard.completed.filter((url) => isNetwork(url))).toEqual([]);
});
