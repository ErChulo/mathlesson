import type { Page } from '@playwright/test';
import { n1Payloads, n2MermaidPayloads, s1Payloads } from '../src/security/__fixtures__/svgPayloads';
import { expect, isNetwork, targetIds, targets, test, type TargetId } from './support/fixtures';

async function openFixture(page: Page, target: TargetId) {
  await page.goto(targets[target].fixture);
  await page.waitForFunction(() => (window as unknown as { __payloadsDone?: unknown }).__payloadsDone, null, { timeout: 50_000 });
  const done = await page.evaluate(() => (window as unknown as { __payloadsDone: { complete: boolean } }).__payloadsDone);
  expect(done, 'every payload reached its renderer').toMatchObject({ complete: true });
}

const pwned = (page: Page) => page.evaluate(() => (window as unknown as { __pwned?: unknown }).__pwned);

for (const target of targetIds) {
  test.describe(`payloads ${target}`, () => {
    test('N3: the S1 corpus runs no script and makes no network request in the real SVG adapter', async ({ page, guard }) => {
      await openFixture(page, target);
      const startUrl = page.url();
      const withoutHash = (url: string) => url.replace(/#.*$/, '');

      for (const name of Object.keys(s1Payloads)) {
        await expect(page.locator(`[data-payload="${name}"] [data-renderer-adapter="svg"]`)).toBeAttached();
      }
      expect(await page.locator('[data-payload] iframe, [data-payload] foreignObject, [data-payload] [srcdoc]').count()).toBe(0);
      expect(await page.locator('[data-payload] animate, [data-payload] set').count()).toBe(0);

      // Activate every link the payloads left behind, as a user click would.
      const links = page.locator('[data-payload] a');
      for (let i = 0; i < (await links.count()); i += 1) await links.nth(i).dispatchEvent('click');
      await page.waitForTimeout(500);

      expect(await pwned(page), 'window.__pwned set by a payload').toBeUndefined();
      // A fragment link (#safe in S1-3) may move the hash; the document must not change.
      expect(withoutHash(page.url())).toBe(startUrl);
      expect(page.frames()).toHaveLength(1);
      expect(guard.dialogs).toEqual([]);
      const allowed = target === 'T1' ? [new URL(targets.T1.fixture).origin] : [];
      expect(guard.requests.filter((url) => isNetwork(url, allowed))).toEqual([]);
      if (target === 'T1') {
        // Same-origin requests are only the fixture's own document and built assets.
        expect(guard.requests.filter((url) => !/^http:\/\/127\.0\.0\.1:4174\/(assets\/[\w.-]+)?$/.test(url))).toEqual([]);
      }
    });

    test('N2: Mermaid classDef values cannot hide the page', async ({ page }, testInfo) => {
      await openFixture(page, target);

      // The control diagram proves Mermaid really rendered, with a classDef, in this browser.
      await expect(page.locator('[data-payload="mermaidControl"] svg')).toBeVisible();

      const outcome: Record<string, string> = {};
      for (const name of Object.keys(n2MermaidPayloads)) {
        const block = page.locator(`[data-payload="${name}"]`);
        outcome[name] = (await block.locator('svg').count()) > 0 ? 'rendered' : ((await block.textContent()) ?? '').trim();
      }
      await testInfo.attach('n2-outcome.json', { body: JSON.stringify(outcome, null, 2), contentType: 'application/json' });

      for (const selector of ['body', 'main', '.topbar']) {
        const element = page.locator(selector).first();
        await expect(element, `${selector} visible`).toBeVisible();
        const style = await element.evaluate((node) => {
          const computed = getComputedStyle(node);
          return { display: computed.display, visibility: computed.visibility };
        });
        expect(style.display, `${selector} display`).not.toBe('none');
        expect(style.visibility, `${selector} visibility`).toBe('visible');
      }
    });

    for (const name of Object.keys(n1Payloads)) {
      test(`N1 ${name}: an inline position:fixed SVG stays inside its block`, async ({ page }) => {
        await openFixture(page, target);
        const svg = page.locator(`[data-payload="${name}"] svg`);
        await expect(svg).toBeAttached();

        const position = await svg.evaluate((node) => getComputedStyle(node).position);
        expect(position).not.toBe('fixed');

        const box = await svg.boundingBox();
        const viewport = page.viewportSize()!;
        expect(box, 'the SVG has a layout box').not.toBeNull();
        expect(box!.width * box!.height, 'the SVG does not cover the viewport').toBeLessThan((viewport.width * viewport.height) / 2);

        // Nothing from the payload sits on top of the page header.
        const header = await page.locator('.topbar').boundingBox();
        const onTop = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.topbar') !== null, [header!.x + 5, header!.y + 5]);
        expect(onTop, 'the page header is not covered').toBe(true);
      });
    }

    test('N1 paintOverflow: an SVG that paints far outside its block is clipped to the block', async ({ page }) => {
      await openFixture(page, target);
      const payload = page.locator('[data-payload="paintOverflow"]');
      await expect(payload.locator('svg')).toBeAttached();
      const block = await payload.locator('.svg-block').boundingBox();
      const viewport = page.viewportSize()!;

      // Points around the block, and the header: none may hit the payload's shape.
      const points: Array<[number, number]> = [
        [block!.x + block!.width + 12, block!.y + block!.height / 2],
        [block!.x + block!.width / 2, block!.y + block!.height + 12],
        [viewport.width - 4, viewport.height - 4],
      ];
      const header = await page.locator('.topbar').boundingBox();
      points.push([header!.x + 5, header!.y + 5]);

      const hits = await page.evaluate(
        (list) => list.filter(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-payload="paintOverflow"] svg')).map(String),
        points.filter(([x, y]) => x >= 0 && y >= 0 && x < viewport.width && y < viewport.height),
      );
      expect(hits, 'points outside the block that hit the payload').toEqual([]);
    });
  });
}
