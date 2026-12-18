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
  // The text of every button below is what v4.9.22 wrote (src/editor/legacyInserts.test.ts compares them).
  { id: 'callout-def', label: 'Definition', html: `<div class="callout def">
  <div class="callout-tag">Definition 1.1</div>
  Content with $math$ here.
</div>
` },
  { id: 'callout-thm', label: 'Theorem', html: `<div class="callout thm">
  <div class="callout-tag">Theorem 1.1</div>
  Statement with $math$.
</div>
` },
  { id: 'callout-id', label: 'Identity', html: `<div class="callout id">
  <div class="callout-tag">Identity</div>
  $$formula$$
</div>
` },
  { id: 'callout-rmk', label: 'Remark', html: `<div class="callout rmk">
  <div class="callout-tag">Remark</div>
  Note text here.
</div>
` },
  { id: 'callout-ex', label: 'Example', html: `<div class="callout ex">
  <div class="callout-tag">Example 1.1</div>
  Worked example here.
</div>
` },
  { id: 'callout-prf', label: 'Proof', html: `<div class="callout prf">
  <div class="callout-tag">Proof</div>
  Proof steps here.
</div>
` },
  { id: 'callout-exr', label: 'Exercise callout', html: `<div class="callout exr">
  <div class="callout-tag">Exercise</div>
  Exercise statement.
</div>
` },
  { id: 'math-display', label: 'Display math', html: `<div class="math-display">
  <div class="math-label">Label</div>
  $$your LaTeX here$$
</div>
` },
  { id: 'grid-2', label: 'Two-column grid', html: `<div class="ml-grid grid-2" data-grid-type="grid-2" data-grid-version="4.2.0">
  <div class="ml-grid-title">Two-column layout</div>
  <div class="ml-grid-cell">
    <h3>Left cell</h3>
    <p>Place prose, math, callouts, plots, diagrams, or exercises here.</p>
  </div>
  <div class="ml-grid-cell">
    <h3>Right cell</h3>
    <div class="math-display">
      <div class="math-label">Example</div>
      $$a^2+b^2=c^2$$
    </div>
  </div>
</div>
` },
  // v4.9.22's formula here lost its backslashes to template escapes; this one is real LaTeX.
  { id: 'grid-3', label: 'Three-column grid', html: `<div class="ml-grid grid-3" data-grid-type="grid-3" data-grid-version="4.2.0">
  <div class="ml-grid-title">Three-column layout</div>
  <div class="ml-grid-cell">
    <h3>Concept</h3>
    <p>State the central idea.</p>
  </div>
  <div class="ml-grid-cell">
    <h3>Formula</h3>
    <div class="math-display">$$f'(x)=\lim_{h\to 0}\frac{f(x+h)-f(x)}{h}$$</div>
  </div>
  <div class="ml-grid-cell">
    <h3>Practice</h3>
    <div class="callout exr">
      <div class="callout-tag">Exercise</div>
      Compute a simple example.
    </div>
  </div>
</div>
` },
  { id: 'comparison-grid', label: 'Comparison', html: `<div class="ml-grid comparison-grid" data-grid-type="comparison-grid" data-grid-version="4.2.0">
  <div class="ml-grid-title">Comparison</div>
  <div class="ml-grid-cell">
    <h3>Object A</h3>
    <p>Describe the first object, method, or definition.</p>
  </div>
  <div class="ml-grid-cell">
    <h3>Object B</h3>
    <p>Describe the second object, method, or definition.</p>
  </div>
</div>
` },
  { id: 'definition-example-grid', label: 'Definition and example', html: `<div class="ml-grid definition-example-grid" data-grid-type="definition-example-grid" data-grid-version="4.2.0">
  <div class="ml-grid-title">Definition and example</div>
  <div class="ml-grid-cell">
    <div class="callout def">
      <div class="callout-tag">Definition</div>
      Define the mathematical object here.
    </div>
  </div>
  <div class="ml-grid-cell">
    <div class="callout ex">
      <div class="callout-tag">Example</div>
      Work a concrete example here.
    </div>
  </div>
</div>
` },
  { id: 'visual-explanation-grid', label: 'Visual and explanation', html: `<div class="ml-grid visual-explanation-grid" data-grid-type="visual-explanation-grid" data-grid-version="4.2.0">
  <div class="ml-grid-title">Visual and explanation</div>
  <div class="ml-grid-cell">
    <div class="svg-wrap">
      <svg viewBox="0 0 240 140" width="100%" height="180" role="img" aria-label="Sample visual">
        <line x1="20" y1="110" x2="220" y2="30" stroke="currentColor" stroke-width="3"/>
        <circle cx="70" cy="90" r="6" fill="currentColor"/>
        <circle cx="160" cy="54" r="6" fill="currentColor"/>
      </svg>
    </div>
  </div>
  <div class="ml-grid-cell">
    <h3>Explanation</h3>
    <p>Explain the visual object or diagram here.</p>
  </div>
</div>
` },
  { id: 'arquero', label: 'Arquero table', html: arqueroBlock },
  { id: 'mermaid', label: 'Mermaid diagram', html: `<div class="mermaid-wrap">
  <div class="mermaid-label">Diagram</div>
  <pre class="mermaid">
flowchart TD
    A[Start] --&gt; B[End]
  </pre>
</div>
` },
  { id: 'jsxgraph-circle', label: 'Geometry: circle theorem', html: '<div class="jxgbox" data-init="circleTheoremBoard" data-title="Circle theorem" style="height:360px;"></div>\n' },
  { id: 'jsxgraph-code', label: 'Geometry: board from code', html: BOARD_EXAMPLE },
  { id: 'jsxgraph-derivative', label: 'Geometry: derivative', html: '<div class="jxgbox" data-init="derivativeBoard" data-title="Derivative" style="height:360px;"></div>\n' },
  { id: 'svg', label: 'SVG drawing', html: `<div class="svg-wrap" data-title="Unit square SVG">
  <svg viewBox="0 0 120 120" width="240" height="240" role="img" aria-label="Unit square">
    <rect x="20" y="20" width="80" height="80" fill="none" stroke="currentColor" stroke-width="3"/>
    <text x="60" y="112" text-anchor="middle" fill="currentColor">unit square</text>
  </svg>
</div>
` },
  { id: 'video', label: 'Video', html: `<div class="manim-slot">
  <div class="manim-header">scene.mp4 — Manim animation</div>
  <video controls preload="none" src="scene.mp4"></video>
</div>
` },
  // v4.9.22's "σ Stats Block": a descriptive summary of 1, 2, 3, 5, 8, 13, 21, to be edited.
  { id: 'stat-block', label: 'Statistics block', html: statisticsBlockHtml({ op: 'summary', dist: 'normal', params: {}, data: '1, 2, 3, 5, 8, 13, 21' }, 'Descriptive statistics') },
  { id: 'pdf-page-break', label: 'Print page break', html: '<hr class="page-break">\n' },
  { id: 'reveal-slide-break', label: 'Slide break', html: '<!-- slide -->\n' },
  { id: 'keep-together', label: 'Keep together when printed', html: `<div class="avoid-break">
  <p>Place content here that should stay together in Print/PDF export.</p>
</div>
` },
  { id: 'allow-split', label: 'Allow split when printed', html: `<div class="allow-break">
  <p>Place naturally long content here, such as a long table or long derivation that may split across pages.</p>
</div>
` },
  { id: 'graph-page', label: 'Graph page', html: `<div class="print-graph-page print-full-width">
  <!-- Place one major graph, JSXGraph board, Mermaid diagram, SVG, or Plotly widget here. -->
</div>
` },
  { id: 'landscape-print', label: 'Landscape page', html: `<div class="print-landscape">
  <p>Place wide content here, such as a wide table, grid, or diagram that benefits from landscape print geometry.</p>
</div>
` },
];

/** The old form's fields: axis labels (2D), the y range (3D) and the height, with its defaults when left out. */
export type ExplorationForm = {
  kind: '2d' | '3d';
  title: string;
  fn: string;
  params: string;
  xmin: number;
  xmax: number;
  xlabel?: string;
  ylabel?: string;
  ymin?: number;
  ymax?: number;
  height?: number;
};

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
export function explorationHtml({ kind, title, fn, params, xmin, xmax, xlabel = 'x', ylabel = 'y', ymin = -3, ymax = 3, height = 260 }: ExplorationForm): string {
  const attributes: Record<string, string> = {
    'data-explore': kind,
    'data-title': title,
    'data-params': JSON.stringify(readParams(params)),
    'data-fn': fn,
    'data-xrange': JSON.stringify([xmin, xmax]),
    ...(kind === '3d' ? { 'data-yrange': JSON.stringify([ymin, ymax]) } : { 'data-xlabel': xlabel, 'data-ylabel': ylabel }),
  };
  if (!readExploration(attributes)) {
    throw new Error('The app cannot draw this: check the function, the range and the parameter ids it uses.');
  }
  const written = Object.entries(attributes).map(([name, value]) => `${name}="${escapeHtml(value)}"`);
  // The old form's layout: the kind, then the rest, ranges and labels on one line, then the height.
  const [kindAttribute, ...rest] = written;
  const range = rest.filter((one) => /^data-(xrange|yrange|xlabel|ylabel)=/.test(one));
  const first = rest.filter((one) => !range.includes(one));
  return `<div class="explore-widget" ${kindAttribute}\n${first.map((one) => `  ${one}`).join('\n')}\n  ${range.join(' ')}\n  style="height:${Math.round(height)}px;">\n</div>\n`;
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

export function statisticsBlockHtml(config: StatConfig, title: string = config.op): string {
  return `<div class="stat-block" data-stat-type="${escapeHtml(config.op)}" data-stat-title="${escapeHtml(title)}" data-stat-config='${escapeHtml(JSON.stringify(config))}'></div>\n`;
}
