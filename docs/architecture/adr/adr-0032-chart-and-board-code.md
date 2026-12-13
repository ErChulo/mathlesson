# ADR-0032: Lesson chart functions and board code are read, never run

Date: 2026-12-13. Status: accepted. Extends ADR-0031; replaces the "inline code is never run, so the board shows as unavailable" rule of ADR-0021.

## Context

v4.9.22 ran two more kinds of lesson JavaScript: `plots` functions, which call `Plotly.newPlot`, and `<script type="text/jsxgraph">` board code. This app runs neither (ADR-0010), so such charts and boards showed only a label.

## Decision

The interpreter of ADR-0031, now `src/scripts/`, reads both.

- A chart function is computed with a `Plotly` that only records what it was asked to draw. The result is copied into plain data: links are removed from its text, images and maps from its layout, and only display settings are kept from its config. The chart adapter draws it.
- Board code gets a `board` that offers `create`, `on`, `update` and `setBoundingBox`, and elements that offer a short list of methods. Only geometric element types are made: no image, button or input. A string is never passed where JSXGraph's parser would evaluate it: formulas written as text are read by the interpreter, text content is given as a function, and so is the kind of a Riemann sum.
- Functions a board keeps (curves, labels, drag handlers) run in the interpreter with their own budget, and one that fails yields no value.
- The step budget is 30 million, because v4.9.22's own Bayes charts need about 9 million. A chart is computed after the page shows, and once.
- What cannot be read shows a message naming it, and the editor's validation and the lesson planner report it.

## Consequences

- Code outside what is listed shows the message. The list can be extended.
- Heavy functions are slower than in v4.9.22: its sequential-update chart took about 3 s on the development machine.
- A function a board calls later cannot be checked in advance; if it fails, what depends on it is not drawn.
- Trace types are still those of the bundled Plotly: scatter, bar and pie (ADR-0017).
- The five chart functions inside v4.9.22 give the same data as when run natively (compared on 2026-12-13). `e2e/figures.e2e.ts` builds every allowed element type under the security policy.
