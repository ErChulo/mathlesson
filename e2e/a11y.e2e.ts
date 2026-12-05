import AxeBuilder from '@axe-core/playwright';
import { expect, openApp, targetIds, test } from './support/fixtures';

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

      const results = await new AxeBuilder({ page }).analyze();
      await testInfo.attach(`axe-results-${theme}.json`, {
        body: JSON.stringify({ violations: results.violations, incomplete: results.incomplete }, null, 2),
        contentType: 'application/json',
      });

      expect(results.violations.filter(blockingImpact).map(summary), 'serious/critical violations').toEqual([]);
      expect(results.incomplete.filter(blockingImpact).map(summary), 'serious/critical incomplete results').toEqual([]);
    });
  }
}
