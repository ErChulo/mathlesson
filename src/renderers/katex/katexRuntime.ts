// Loaded only through import() from katexAdapter.ts (gate G6), so KaTeX's code, CSS and fonts
// stay out of the initial load on T1. T2 inlines every dynamic import into the one file.
import 'katex/dist/katex.min.css';
import katex from 'katex';

export default katex;
