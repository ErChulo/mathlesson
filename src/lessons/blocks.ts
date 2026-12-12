import type { BlockType, LessonBlock } from './types';

// Order matters: the first match wins (legacy schemaNodeType).
const selectors: Array<[string, BlockType]> = [
  ['h1, h2, h3, h4, h5, h6', 'heading'],
  ['p', 'paragraph'],
  ['hr', 'break'],
  ['.avoid-break, .allow-break, .print-graph-page, .print-landscape, .print-full-width, .print-compact', 'layout-control'],
  ['.ml-grid', 'grid'],
  ['[data-explore="2d"]', 'explore-2d'],
  ['[data-explore="3d"]', 'explore-3d'],
  ['[data-plot], .plot', 'plotly'],
  ['.jsx-wrap, .jxgbox', 'jsxgraph'],
  ['pre.mermaid, .mermaid-wrap, .mermaid-rendered', 'mermaid'],
  ['.aq-wrap, table', 'table'],
  ['.stat-block', 'stat-block'],
  ['.svg-wrap, svg', 'svg'],
  ['.manim-slot, video', 'manim'],
  ['.exercise-widget, .exr', 'exercise'],
  ['.math-display, .katex-display', 'math'],
  ['.callout', 'callout'],
];

function descendantOrSelf(element: Element, selector: string): Element | null {
  return element.matches(selector) ? element : element.querySelector(selector);
}

function rendererSourceOf(element: Element, type: BlockType): string {
  const data = (element as HTMLElement).dataset ?? {};
  if (type === 'mermaid') return (descendantOrSelf(element, 'pre.mermaid') ?? element).textContent?.trim() ?? '';
  if (type === 'jsxgraph') {
    const script = element.querySelector('script[type="text/jsxgraph"]');
    return script?.textContent?.trim() || data.init || data.jsx || element.outerHTML;
  }
  if (type === 'explore-2d' || type === 'explore-3d') {
    return JSON.stringify({ explore: data.explore ?? '', fn: data.fn ?? '', params: data.params ?? '' });
  }
  if (type === 'stat-block') return data.statConfig || element.outerHTML;
  return element.outerHTML;
}

/** Splits section HTML into its top-level blocks. DOMParser documents never run scripts or load resources. */
export function parseBlocks(content: string): LessonBlock[] {
  // The explicit <body> keeps leading <style>, <script> and comments out of <head>.
  const { body } = new DOMParser().parseFromString(`<body>${content}`, 'text/html');
  const blocks: LessonBlock[] = [];

  for (const node of body.childNodes) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;
      const type = selectors.find(([selector]) => element.matches(selector))?.[1] ?? 'html-fallback';
      blocks.push({
        type,
        originalType: element.localName,
        rendererSource: rendererSourceOf(element, type),
        displayHTML: element.outerHTML,
      });
    } else if (node.nodeType === Node.COMMENT_NODE) {
      const source = `<!--${node.textContent}-->`;
      const type = node.textContent?.trim().toLowerCase() === 'slide' ? 'layout-control' : 'html-fallback';
      blocks.push({ type, originalType: '#comment', rendererSource: source, displayHTML: source });
    } else if (node.textContent?.trim()) {
      const text = node.textContent;
      const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      blocks.push({ type: 'paragraph', originalType: '#text', rendererSource: text, displayHTML: escaped });
    }
  }
  return blocks;
}
