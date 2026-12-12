# ADR-0021: JSXGraph for the geometry boards, named boards only

Date: 2026-12-12. Status: accepted.

## Decision

- Bundle `jsxgraph` 1.14.4 (used under its MIT option) and load it through `import()` when a section has a board.
- A lesson picks a board by name (`data-init`). The app holds the code of the two boards of v4.9.22. Inline `text/jsxgraph` code, which v4.9.22 ran, is never run; such a board shows as unavailable.
- Board code passes JSXGraph numbers, elements and functions, never strings, and draws graphs as parametric curves (its `functiongraph` element passes the parser a string itself): the parser evaluates strings as code, which the content security policy blocks. Text is drawn in the SVG, not set as HTML.
- JSXGraph's stylesheet is not used; the app styles the container with its own tokens.

The budget grows: a new `jsxgraph` lazy chunk (971 KiB, 253 KiB gzip), and the offline file to 8773 KiB. The budget check fails if JSXGraph reaches the initial load.

## Alternatives

- Drawing the two boards by hand in SVG: much smaller, but a second geometry engine to maintain, and no board for lessons that need one later.
- Importing only the modules used from JSXGraph's sources: it has no supported entry for that.
