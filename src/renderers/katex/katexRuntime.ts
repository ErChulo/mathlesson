// Loaded only through import() from katexAdapter.ts (gate G6), so KaTeX's code, CSS and fonts
// stay out of the initial load on T1. T2 inlines every dynamic import into the one file.
import 'katex/dist/katex.min.css';
import katex from 'katex';
import renderMathInElement from 'katex/contrib/auto-render';

export default katex;

/**
 * The author's IAN components hold macro text, not TeX (ADR-0039). A copy of actuarial/tags.ts, not an
 * import: a module shared with the entry chunk lands in this chunk and pulls KaTeX into the initial load
 * (gate G6). katexIgnoresIan.test.ts holds the two equal.
 */
export const IGNORED_ACTUARIAL_TAGS = [
  'angl', 'roof', 'preced', 'twolet', 'symb', 'ax', 'annuity', 'sx', 'ex', 'px', 'qx', 'lx', 'dx', 'vx', 'wx', 'math',
].map((tag) => `act-${tag}`);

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
    ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'svg', 'option', 'select', 'math', ...IGNORED_ACTUARIAL_TAGS],
    ignoredClasses: ['ml-slot'],
  });
}
