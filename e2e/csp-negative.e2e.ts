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

// ADR-0038: lessons may use the web, as in v4.9.22. Scripts, objects and base addresses stay closed (above).
test('CSP T2: a lesson may fetch from the web (the policy no longer blocks it)', async ({ page, guard }) => {
  await page.route('https://data.example.test/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: 'hello' }),
  );
  await openApp(page, 'T2');
  const outcome = await page.evaluate(async () => (await fetch('https://data.example.test/x.txt')).text());
  expect(outcome).toBe('hello');
  expect(await guard.violations()).toEqual([]);
});
