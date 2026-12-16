import AxeBuilder from '@axe-core/playwright';
import { expect, openApp, openNavigation, targetIds, test } from './support/fixtures';

type Finding = { id: string; impact?: string | null; nodes: Array<{ target: unknown[] }> };

const blockingImpact = (finding: Finding) => finding.impact === 'serious' || finding.impact === 'critical';
const summary = (finding: Finding) => ({ id: finding.id, impact: finding.impact, targets: finding.nodes.map((node) => node.target.join(' ')) });

// Scope: the default screen, in the dark theme and in the light theme (gate G5).
//
// axe reports some failures as "incomplete" (needs review) rather than "violations".
// U1 (aria-label on a plain div) is one of them in axe 4.14, so serious and critical
// incomplete results block too. Since gate G5 the page background is a solid surface
// token, so axe computes color contrast: color-contrast has no exception any more.
const themes = ['dark', 'light'] as const;

for (const target of targetIds) {
  for (const theme of themes) {
    test(`axe ${target} ${theme}: 0 serious and 0 critical findings on the main screen`, async ({ page }, testInfo) => {
      // The light theme comes from prefers-color-scheme (U6); playwright.config.ts pins dark.
      if (theme === 'light') await page.emulateMedia({ colorScheme: 'light' });
      await openApp(page, target);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.fonts.ready);

      await expect(page.locator('.lesson-content .katex').first()).toBeVisible();
      // The demo's curve loads lazily; scan it, not a screen that is still filling in.
      await expect(page.locator('.lesson-content .js-plotly-plot .xtick').first()).toBeVisible();

      const results = await new AxeBuilder({ page }).analyze();
      await testInfo.attach(`axe-results-${theme}.json`, {
        body: JSON.stringify({ violations: results.violations, incomplete: results.incomplete }, null, 2),
        contentType: 'application/json',
      });

      expect(results.violations.filter(blockingImpact).map(summary), 'serious/critical violations').toEqual([]);
      // axe cannot judge the contrast of typeset math: one- or two-character glyphs, math
      // alphanumerics, and boxes stacked on each other. Those nodes are dropped from "incomplete"
      // only, and the assertion below holds them to the color of the text around them.
      // Nor can it judge chart labels, which lie between Plotly's stacked SVG layers, or the short
      // axis labels of the 3D surface: they are dropped the same way, and the contrast of every
      // label is measured below.
      const incomplete = [];
      for (const finding of results.incomplete.filter(blockingImpact)) {
        if (finding.id !== 'color-contrast') {
          incomplete.push(summary(finding));
          continue;
        }
        const nodes = [];
        for (const node of finding.nodes) {
          const reasons = node.any.map((check) => (check.data as { messageKey?: string } | null)?.messageKey ?? '');
          // A surface label lies on the drawing itself, which axe reports as an image behind it.
          const onSurface = await page.locator(String(node.target[0])).first().evaluate((element) => Boolean(element.closest('.surface-axis')));
          const unjudgeable = reasons.every((reason) => ['shortTextContent', 'nonBmp', 'bgOverlap', ...(onSurface ? ['imgNode'] : [])].includes(reason));
          const judgedBelow = await page
            .locator(String(node.target[0]))
            .first()
            .evaluate((element) => Boolean(element.closest('.katex, .js-plotly-plot, .surface-axis') ?? element.querySelector('.katex')));
          if (!(unjudgeable && judgedBelow)) nodes.push(node);
        }
        if (nodes.length) incomplete.push(summary({ ...finding, nodes }));
      }
      expect(incomplete, 'serious/critical incomplete results').toEqual([]);

      const recolored = await page
        .locator('.lesson-content .katex')
        .evaluateAll((elements) =>
          elements
            .filter((element) =>
              [element, ...element.querySelectorAll('*')].some(
                (part) => getComputedStyle(part).color !== getComputedStyle(element.parentElement!).color,
              ),
            )
            .map((element) => element.textContent),
        );
      expect(recolored, 'math in a color other than the text around it').toEqual([]);

      const faint = await page.locator('.js-plotly-plot text, .surface-axis text').evaluateAll((labels) => {
        const channels = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
        const luminance = (color: string) =>
          channels(color)
            .slice(0, 3)
            .map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
            .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        return labels.flatMap((label) => {
          let behind: Element | null = label.closest('.js-plotly-plot, .surface');
          while (behind && channels(getComputedStyle(behind).backgroundColor)[3] === 0) behind = behind.parentElement;
          const [low, high] = [getComputedStyle(label).fill, getComputedStyle(behind ?? document.body).backgroundColor].map(luminance).sort((a, b) => a - b);
          const ratio = (high + 0.05) / (low + 0.05);
          return ratio >= 4.5 ? [] : [`${label.textContent}: ${ratio.toFixed(2)}`];
        });
      });
      expect(faint, 'chart labels under 4.5:1').toEqual([]);
    });
  }
}

for (const target of targetIds) {
  test(`axe ${target}: 0 serious and 0 critical violations on a submitted quiz`, async ({ page }) => {
    await openApp(page, target);
    await openNavigation(page);
    await page.getByRole('button', { name: /^Quiz/ }).click();
    // The previous page, with its own math fields, stays until the quiz has loaded.
    await expect(page.getByRole('group', { name: 'Question 4 of 5' }).locator('math-field')).toBeVisible();
    await page.getByRole('button', { name: 'Submit quiz' }).click();
    await expect(page.getByRole('status', { name: 'Quiz score' })).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.filter(blockingImpact).map(summary), 'serious/critical violations').toEqual([]);
  });
}

// The tool panels, each after it has produced a result.
const toolPanels = [
  { name: 'Calculator', act: ['Derivative example', 'Run'] },
  { name: 'Statistics', act: ['Regression example', 'Run'] },
  { name: 'Lesson editor', act: ['Add question', 'Edit by block'] },
  { name: 'Lesson planner', act: [] },
  { name: 'Authoring guide', act: ['Copy prompt'] },
];

for (const target of targetIds) {
  for (const { name, act } of toolPanels) {
    test(`axe ${target}: 0 serious and 0 critical violations on ${name}`, async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByRole('button', { name: 'Advanced panels' }).click();
      await openNavigation(page);
      await page.getByRole('button', { name }).click();
      for (const button of act) await page.getByRole('button', { name: button, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name }).first()).toBeVisible();

      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.filter(blockingImpact).map(summary), 'serious/critical violations').toEqual([]);
    });
  }
}
