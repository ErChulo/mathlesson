// The planner's "Active Tool Adapters" table (v4.9.22): which tools a lesson uses, and where.
import type { Lesson } from '../lessons/types';

const TOOLS = [
  { label: 'KaTeX', selector: '.math-display, .katex, .katex-display', slides: 'rendered in deck', print: 'avoid-break for displays' },
  { label: 'Plotly / Explore', selector: '[data-plot], .explore-widget', slides: 'dedicated slide recommended', print: 'avoid-break' },
  { label: 'Arquero', selector: '.aq-wrap, .aq-body', slides: 'not drawn: lessons run no JavaScript', print: 'allow-break for long tables' },
  { label: 'Mermaid', selector: 'pre.mermaid, .mermaid-wrap', slides: 'dedicated slide recommended', print: 'avoid-break' },
  { label: 'JSXGraph', selector: '.jsx-wrap, .jxgbox', slides: 'dedicated slide recommended', print: 'avoid-break' },
  { label: 'Statistics / Probability', selector: '.stat-block, .stat-plot', slides: 'split dense outputs', print: 'avoid-break' },
  { label: 'Calculator', selector: '.calc-latex-box, .exercise-widget, math-field', slides: 'split derivations', print: 'avoid-break' },
  { label: 'Manim Video', selector: '.manim-slot, video', slides: 'dedicated slide recommended', print: 'static placeholder' },
  { label: 'SVG', selector: '.svg-wrap, svg', slides: 'dedicated slide recommended', print: 'avoid-break' },
];

export function toolInventory(lesson: Lesson) {
  const sections = lesson.sections.map((section) => ({ label: section.label, body: new DOMParser().parseFromString(`<body>${section.content}`, 'text/html').body }));
  return TOOLS.flatMap((tool) => {
    const used = sections.flatMap(({ label, body }) => {
      // An element inside another of the same tool is the same block.
      const count = [...body.querySelectorAll(tool.selector)].filter((node) => !node.parentElement?.closest(tool.selector)).length;
      return count ? [{ label, count }] : [];
    });
    return used.length ? [{ label: tool.label, sections: used, slides: tool.slides, print: tool.print }] : [];
  });
}
