import AxeBuilder from '@axe-core/playwright';
import { expect, openApp, targetIds, test } from './support/fixtures';

type Finding = { id: string; impact?: string | null; nodes: Array<{ target: unknown[] }> };

const blockingImpact = (finding: Finding) => finding.impact === 'serious' || finding.impact === 'critical';
const summary = (finding: Finding) => ({ id: finding.id, impact: finding.impact, targets: finding.nodes.map((node) => node.target.join(' ')) });

// Scope: the default screen in the default (dark) theme. The light theme is gate G5 (ADR-0015).
//
// axe reports some failures as "incomplete" (needs review) rather than "violations".
// U1 (aria-label on a plain div) is one of them in axe 4.14, so serious and critical
// incomplete results block too. The one exception is color-contrast: axe cannot
// compute contrast over the shell's background gradient and marks every text node
// incomplete. Those results are attached to the report for gate G5, not asserted.
const reviewOnly = new Set(['color-contrast']);

for (const target of targetIds) {
  test(`axe ${target}: 0 serious and 0 critical findings on the main screen`, async ({ page }, testInfo) => {
    await openApp(page, target);

    const results = await new AxeBuilder({ page }).analyze();
    await testInfo.attach('axe-results.json', {
      body: JSON.stringify({ violations: results.violations, incomplete: results.incomplete }, null, 2),
      contentType: 'application/json',
    });

    expect(results.violations.filter(blockingImpact).map(summary), 'serious/critical violations').toEqual([]);
    expect(
      results.incomplete.filter((finding) => blockingImpact(finding) && !reviewOnly.has(finding.id)).map(summary),
      'serious/critical incomplete results',
    ).toEqual([]);
  });
}
