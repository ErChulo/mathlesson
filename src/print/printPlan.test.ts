import { describe, expect, it } from 'vitest';
import { printPlan } from './printPlan';

const plan = (content: string) => printPlan([{ id: 's', label: '§1', content }])[0];

describe('print planner (v4.9.22 rules)', () => {
  it('estimates pages and risk from what the section holds', () => {
    expect(plan('<p>short</p>')).toMatchObject({ risk: 'low', estimatedPages: 1, actions: [] });
    expect(plan(`<p>${'x'.repeat(5000)}</p>`)).toMatchObject({ risk: 'high', estimatedPages: 3 });
  });

  it('suggests the print classes a visual section lacks', () => {
    const tokens = plan('<div data-plot="a"></div><div class="jxgbox" data-init="derivativeBoard"></div>').actions.map((action) => action.token);

    expect(tokens).toEqual(['print-full-width', 'print-graph-page', 'page-break', 'avoid-break', 'landscape']);
  });

  it('is quiet once the classes are there', () => {
    const tokens = plan('<div class="print-graph-page avoid-break"><div data-plot="a"></div></div><hr class="page-break">').actions.map((action) => action.token);

    expect(tokens).toEqual(['print-full-width']);
  });
});
