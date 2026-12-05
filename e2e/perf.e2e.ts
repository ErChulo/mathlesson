import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, targetIds, targets, test } from './support/fixtures';

// Gate G6: time to the first visible <h1> on the main screen, Chromium desktop only.
// One sample is noisy, so the test takes the median of 5 cold loads, each in a fresh context.
// The limit is in perf-budget.json (runtime.firstHeadingMedianMs), set from CI runs; see
// docs/testing/perf-budget.md.

const LOADS = 5;
const budget = JSON.parse(readFileSync(join(process.cwd(), 'perf-budget.json'), 'utf8')) as {
  runtime: { firstHeadingMedianMs: number };
};

// Injected before any page script; init scripts are exempt from the page CSP.
// performance.now() counts from the navigation start (timeOrigin).
const probe = `
  window.__firstHeadingMs = null;
  (function tick() {
    const h = document.querySelector('h1');
    if (h) {
      const box = h.getBoundingClientRect();
      if (box.width > 0 && box.height > 0 && getComputedStyle(h).visibility === 'visible') {
        window.__firstHeadingMs = performance.now();
        return;
      }
    }
    requestAnimationFrame(tick);
  })();`;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

for (const target of targetIds) {
  test(`first visible heading, median of ${LOADS} loads (${target})`, async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-desktop', 'runtime budget is measured on Chromium desktop only');

    const samples: number[] = [];
    for (let i = 0; i < LOADS; i += 1) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
      const page = await context.newPage();
      await page.addInitScript(probe);
      await page.goto(targets[target].app);
      await page.waitForFunction(() => (window as unknown as { __firstHeadingMs: number | null }).__firstHeadingMs !== null);
      samples.push(await page.evaluate(() => (window as unknown as { __firstHeadingMs: number }).__firstHeadingMs));
      await context.close();
    }

    const result = { target, samples: samples.map((s) => Math.round(s)), medianMs: Math.round(median(samples)), limitMs: budget.runtime.firstHeadingMedianMs };
    console.log(`perf ${JSON.stringify(result)}`);
    await testInfo.attach(`first-heading-${target}`, { body: JSON.stringify(result, null, 2), contentType: 'application/json' });

    expect(result.medianMs, `median first-heading time on ${target}`).toBeLessThanOrEqual(budget.runtime.firstHeadingMedianMs);
  });
}
