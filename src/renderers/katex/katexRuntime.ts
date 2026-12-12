// Loaded only through import() from katexAdapter.ts (gate G6), so KaTeX's code, CSS and fonts
// stay out of the initial load on T1. T2 inlines every dynamic import into the one file.
import 'katex/dist/katex.min.css';
import katex from 'katex';
import renderMathInElement from 'katex/contrib/auto-render';

export default katex;

/** Typesets the delimited math inside sanitized lesson HTML, with the v4.9.22 delimiters. */
export function typesetMath(element: HTMLElement): void {
  renderMathInElement(element, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\[', right: '\\]', display: true },
      { left: '\\(', right: '\\)', display: false },
    ],
    throwOnError: false,
    trust: false,
    ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'svg', 'option', 'select', 'math'],
    ignoredClasses: ['ml-slot'],
  });
}
