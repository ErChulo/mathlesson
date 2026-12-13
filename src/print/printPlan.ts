// The v4.9.22 print/PDF planner: what each section will need on paper.
import type { LessonSection } from '../lessons/types';

export type PrintPlan = { label: string; risk: 'low' | 'medium' | 'high'; score: number; estimatedPages: number; actions: Array<{ token: string; text: string }> };

/** Score points one printed page holds. */
const PAGE = 2300;

function countIn(content: string) {
  const { body } = new DOMParser().parseFromString(`<body>${content}`, 'text/html');
  const all = (selector: string) => body.querySelectorAll(selector).length;
  const outer = (selector: string) => [...body.querySelectorAll(selector)].filter((element) => !element.parentElement?.closest(selector)).length;
  return {
    text: (body.textContent ?? '').replace(/\s+/g, ' ').trim().length,
    tables: all('table'),
    rows: all('tr'),
    plots: outer('[data-plot], .plot, [data-explore], .explore-widget, .stat-block'),
    boards: outer('.jsx-wrap, .jxgbox'),
    diagrams: outer('.mermaid-wrap, pre.mermaid, .svg-wrap, svg'),
    equations: (content.match(/\$\$[\s\S]*?\$\$|\\\(|\\\[/g) ?? []).length,
    callouts: all('.callout'),
    avoid: all('.avoid-break'),
    allow: all('.allow-break'),
    graphPages: all('.print-graph-page'),
    breaks: all('.page-break'),
  };
}

function planSection(section: LessonSection, index: number): PrintPlan {
  const c = countIn(section.content);
  const graphs = c.plots + c.boards;
  const visuals = graphs + c.diagrams;
  const score = c.text + c.rows * 65 + c.tables * 220 + visuals * 950 + c.equations * 55 + c.callouts * 150;
  const actions: PrintPlan['actions'] = [];
  const add = (when: boolean, token: string, text: string) => {
    if (when) actions.push({ token, text });
  };
  add(graphs > 0, 'print-full-width', 'Wrap the graph or board in print-full-width so it does not run into the paper edge.');
  add(graphs > 0 && c.graphPages === 0, 'print-graph-page', 'Wrap the graph in print-graph-page if it is cut off or squeezed.');
  add(visuals > 1 && c.breaks === 0, 'page-break', 'Insert a page break, or wrap each major visual separately.');
  add(c.rows > 24 && c.allow === 0, 'allow-break', 'Wrap long tables in allow-break so they can continue on the next page.');
  add(c.equations > 9 && c.breaks === 0, 'page-break', 'Split long derivations into page-sized parts.');
  add(visuals > 0 && c.avoid === 0, 'avoid-break', 'Wrap small graphs, diagrams and callouts in avoid-break.');
  add(visuals >= 2, 'landscape', 'Consider the landscape preset.');
  add(c.text > 3200, 'print-compact', 'Consider print-compact for dense text.');
  return {
    label: section.label || `Section ${index + 1}`,
    risk: score > 4600 || visuals >= 3 || c.rows > 35 ? 'high' : score > 2600 || visuals >= 1 || c.rows > 18 ? 'medium' : 'low',
    score,
    estimatedPages: Math.max(1, Math.ceil(score / PAGE)),
    actions,
  };
}

export const printPlan = (sections: LessonSection[]) => sections.map(planSection);
