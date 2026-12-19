# A hand-written lesson with every block type, compared with v4.9.22 (2026-12-18)

Tool: `LESSONS=handwritten node tools/parity/compare-apps.mjs imported`. The lesson is
`tools/parity/fixtures/lessons/handwritten.json`: 34 sections, imported into both apps. It has:

- Every block the old Insert bar writes (callouts, math display, five grids, Mermaid, board, table from data, Manim,
  statistics block, page and slide breaks, keep together, allow split, graph page, landscape, SVG).
- A 2D and a 3D exploration, an exercise, a plot, a table, an image.
- Math in the four ways to write it, lists, code, a quote, details, styled HTML and symbols.
- A quiz with the four question types.

Result: 31 of 34 sections identical, and the quiz identical (right, wrong and empty answers).

| Difference | Reason |
| --- | --- |
| Manim block with a missing video file: the new app showed no message | **Lost function, fixed.** v4.9.22 starts loading each video, so a missing file is reported. A video with `preload="none"` never tried in the new app. It now starts loading, as v4.9.22 does |
| That message now reads "Check that the file is in the same folder as the app" instead of "...the HTML file and video file are in the same folder" | Wording; the new app is not always one HTML file |
| Statistics block and 2D exploration: chart axis tick spacing | Chart library choice, as in [lessons](lessons.md) |
