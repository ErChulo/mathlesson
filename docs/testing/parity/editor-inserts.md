# Editor Insert buttons, side by side (2026-12-18)

How: `tools/parity/fixtures/legacy-inserts.json` holds what each of the 29 Insert buttons of v4.9.22 wrote into a section,
read from the old app itself. `src/editor/legacyInserts.test.ts` checks the new buttons write the same text.

Result:

- 24 buttons now write exactly the old text. 17 of them did not before (different placeholder wording, a missing
  `data-grid-version`, no mermaid wrapper, no `data-title` on the SVG, no `data-stat-title` on the statistics block).
- Differences that stay:
  - Three-column grid: the old formula lost its backslashes to template escapes (a tab and a form feed ended up in the
    LaTeX). The new one is real LaTeX. Everything else in that block is the old text.
  - Board from code: the app reads board code but does not run it (ADR-0031), so it offers three ready-made boards
    instead of one code board.
  - The old "manim" button is the "Video" button here; its text is the same.
- The three buttons with a form (2D plot, 3D surface, exercise): the old form had fields the new one lacked. Fixed
  (tests first): x label and y label (2D), y range (3D), and the plot height. The height written in a plot's style now
  also sets the size of the drawn plot, as it did in v4.9.22 (`prepareSection.test.ts`, `exploration.test.ts`).
- The old form did not escape the title: a title with a quote broke the block. The new form escapes it.

Not compared here: saving, deleting, importing, exporting and editing questions in the editor. Those have their own
tests (`LessonEditor`, `QuestionEditor`, e2e); they were not compared side by side with the old app in this piece.
