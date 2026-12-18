// What the editor can insert (v4.9.22 insert toolbar), and the forms' HTML.
import { readExploration } from '../explore/exploration';
import type { StatConfig } from '../statistics/compute';

export const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

const callout = (kind: string, tag: string, body: string) => `<div class="callout ${kind}">
  <div class="callout-tag">${tag}</div>
  ${body}
</div>
`;

const grid = (kind: string, title: string, cells: string[]) => `<div class="ml-grid ${kind}" data-grid-type="${kind}">
  <div class="ml-grid-title">${title}</div>
${cells.map((cell) => `  <div class="ml-grid-cell">\n    ${cell}\n  </div>`).join('\n')}
</div>
`;

const wrapper = (className: string, body: string) => `<div class="${className}">\n  ${body}\n</div>\n`;

export type Snippet = { id: string; label: string; html: string };

/** v4.9.22's example. The app reads and computes it; it is not run (ADR-0031). */
/** v4.9.22's board with code of its own. */
export const BOARD_CODE = `const A = board.create('point', [-2, 1], {name:'A'});
const B = board.create('point', [2, 1], {name:'B'});
board.create('line', [A, B], {strokeColor:'#5ecbff', strokeWidth:2});`;
export const BOARD_EXAMPLE = `<div class="jsx-wrap" data-jsx="line-demo" data-title="Line demo" style="height:300px;">
  <script type="text/jsxgraph">
${BOARD_CODE}
  </script>
</div>
`;

export const ARQUERO_EXAMPLE = `const raw = [
  {group:"A", value:10},
  {group:"A", value:14},
  {group:"B", value:20},
  {group:"B", value:22}
];
const tbl = aq.from(raw)
  .groupby("group")
  .rollup({ avg_value: d => aq.op.mean(d.value) })
  .orderby("group");
return renderAqTable(tbl, "Arquero summary");`;

const arqueroBlock = `<div class="aq-wrap" data-aq-title="Arquero summary">
  <script type="text/arquero">
${ARQUERO_EXAMPLE}
  </script>
</div>
`;

export const snippets: Snippet[] = [
  { id: 'callout-def', label: 'Definition', html: callout('def', 'Definition 1.1', 'Content with $x$ here.') },
  { id: 'callout-thm', label: 'Theorem', html: callout('thm', 'Theorem 1.1', 'Statement with $x$.') },
  { id: 'callout-id', label: 'Identity', html: callout('id', 'Identity', '$$a^2-b^2=(a-b)(a+b)$$') },
  { id: 'callout-rmk', label: 'Remark', html: callout('rmk', 'Remark', 'Note text here.') },
  { id: 'callout-ex', label: 'Example', html: callout('ex', 'Example 1.1', 'Worked example here.') },
  { id: 'callout-prf', label: 'Proof', html: callout('prf', 'Proof', 'Proof steps here.') },
  { id: 'callout-exr', label: 'Exercise callout', html: callout('exr', 'Exercise', 'Exercise statement.') },
  { id: 'math-display', label: 'Display math', html: wrapper('math-display', '<div class="math-label">Label</div>\n  $$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$') },
  {
    id: 'grid-2',
    label: 'Two-column grid',
    html: grid('grid-2', 'Two-column layout', ['<h3>Left</h3>\n    <p>Left cell.</p>', '<h3>Right</h3>\n    <p>Right cell.</p>']),
  },
  {
    id: 'grid-3',
    label: 'Three-column grid',
    html: grid('grid-3', 'Three-column layout', ['<h3>Concept</h3>\n    <p>The idea.</p>', '<h3>Formula</h3>\n    $$f(x)=x^2$$', '<h3>Practice</h3>\n    <p>Try it.</p>']),
  },
  {
    id: 'comparison-grid',
    label: 'Comparison',
    html: grid('comparison-grid', 'Comparison', ['<h3>Object A</h3>\n    <p>First.</p>', '<h3>Object B</h3>\n    <p>Second.</p>']),
  },
  {
    id: 'definition-example-grid',
    label: 'Definition and example',
    html: grid('definition-example-grid', 'Definition and example', [
      callout('def', 'Definition', 'Define the object.').trim(),
      callout('ex', 'Example', 'Work an example.').trim(),
    ]),
  },
  {
    id: 'visual-explanation-grid',
    label: 'Visual and explanation',
    html: grid('visual-explanation-grid', 'Visual and explanation', [
      '<svg viewBox="0 0 240 140" role="img" aria-label="Sample visual"><line x1="20" y1="110" x2="220" y2="30" stroke="currentColor" stroke-width="3"/></svg>',
      '<h3>Explanation</h3>\n    <p>Say what the picture shows.</p>',
    ]),
  },
  { id: 'arquero', label: 'Arquero table', html: arqueroBlock },
  { id: 'mermaid', label: 'Mermaid diagram', html: '<pre class="mermaid">\nflowchart TD\n    A[Start] --> B{Condition}\n    B -->|Yes| C[Result 1]\n    B -->|No| D[Result 2]\n</pre>\n' },
  { id: 'jsxgraph-circle', label: 'Geometry: circle theorem', html: '<div class="jxgbox" data-init="circleTheoremBoard" data-title="Circle theorem" style="height:360px;"></div>\n' },
  { id: 'jsxgraph-code', label: 'Geometry: board from code', html: BOARD_EXAMPLE },
  { id: 'jsxgraph-derivative', label: 'Geometry: derivative', html: '<div class="jxgbox" data-init="derivativeBoard" data-title="Derivative" style="height:360px;"></div>\n' },
  {
    id: 'svg',
    label: 'SVG drawing',
    html: wrapper(
      'svg-wrap',
      '<svg viewBox="0 0 120 120" width="240" height="240" role="img" aria-label="Unit square">\n    <rect x="20" y="20" width="80" height="80" fill="none" stroke="currentColor" stroke-width="3"/>\n  </svg>',
    ),
  },
  { id: 'video', label: 'Video', html: wrapper('manim-slot', '<div class="manim-header">scene.mp4</div>\n  <video controls preload="none" src="scene.mp4"></video>') },
  // v4.9.22's "σ Stats Block": a descriptive summary of 1, 2, 3, 5, 8, 13, 21, to be edited.
  { id: 'stat-block', label: 'Statistics block', html: statisticsBlockHtml({ op: 'summary', dist: 'normal', params: {}, data: '1, 2, 3, 5, 8, 13, 21' }) },
  { id: 'pdf-page-break', label: 'Print page break', html: '<hr class="page-break">\n' },
  { id: 'reveal-slide-break', label: 'Slide break', html: '<!-- slide -->\n' },
  { id: 'keep-together', label: 'Keep together when printed', html: wrapper('avoid-break', '<p>Content that should stay on one page.</p>') },
  { id: 'allow-split', label: 'Allow split when printed', html: wrapper('allow-break', '<p>Long content that may split across pages.</p>') },
  { id: 'graph-page', label: 'Graph page', html: wrapper('print-graph-page print-full-width', '<p>One major graph or diagram.</p>') },
  { id: 'landscape-print', label: 'Landscape page', html: wrapper('print-landscape', '<p>Wide content.</p>') },
];

export type ExplorationForm = { kind: '2d' | '3d'; title: string; fn: string; params: string; xmin: number; xmax: number };

/** One parameter per line: id, label, min, max, step, value. */
function readParams(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [id, label, ...numbers] = line.split(',').map((part) => part.trim());
      const [min, max, step, value] = numbers.map(Number);
      if (numbers.length !== 4 || ![min, max, step, value].every(Number.isFinite)) {
        throw new Error(`Write each parameter as: id, label, min, max, step, value. Not "${line}".`);
      }
      return { id, label, min, max, step, value };
    });
}

/** Throws with a message to show when the app could not draw what was written. */
export function explorationHtml({ kind, title, fn, params, xmin, xmax }: ExplorationForm): string {
  const attributes: Record<string, string> = {
    'data-explore': kind,
    'data-title': title,
    'data-params': JSON.stringify(readParams(params)),
    'data-fn': fn,
    'data-xrange': JSON.stringify([xmin, xmax]),
    ...(kind === '3d' ? { 'data-yrange': JSON.stringify([xmin, xmax]) } : {}),
  };
  if (!readExploration(attributes)) {
    throw new Error('The app cannot draw this: check the function, the range and the parameter ids it uses.');
  }
  const written = Object.entries(attributes).map(([name, value]) => `  ${name}="${escapeHtml(value)}"`);
  return `<div class="explore-widget"\n${written.join('\n')}>\n</div>\n`;
}

/** `notation: 'ian'`: the answer is an `act-*` element, and the student's entry is compared as that symbol (ADR-0040). */
export type ExerciseForm = { type: 'math' | 'free'; prompt: string; answer: string; hint: string; notation?: 'ian' };

export function exerciseHtml({ type, prompt, answer, hint, notation }: ExerciseForm): string {
  const symbol = type === 'math' && notation === 'ian' ? ' data-notation="ian"' : '';
  return `<div class="exercise-widget" data-type="${type}"${symbol} data-answer="${escapeHtml(answer)}" data-hint="${escapeHtml(hint)}">
  <div class="exercise-prompt">${escapeHtml(prompt)}</div>
</div>
`;
}

export function statisticsBlockHtml(config: StatConfig): string {
  return `<div class="stat-block" data-stat-type="${escapeHtml(config.op)}" data-stat-config="${escapeHtml(JSON.stringify(config))}"></div>\n`;
}
