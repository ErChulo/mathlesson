# Parity record: v4.9.22 and the React app

Date: 2026-12-15, extended 2026-12-16. React: `main` after v0.4.0-rc.11. Legacy: the preserved file, checksums verified.

**Requirement (user, 2026-12-15):** every feature of the original is migrated, including the ones
earlier decisions dropped or reduced. The notebook redesign and where controls sit stay.

**Status, 2026-12-18:** every gap below is built, and eleven side-by-side comparisons with v4.9.22 (next section) found
no loss of function that is still open. All of it ran in Chromium on a computer. No real phone was used.

**Decision 2026-12-18 (ADR-0042):** web loading of code (CDN libraries, as v4.9.22 did) is deliberately not carried over; the
owner chose to keep the app offline-capable and bundled. This is a recorded difference, not a gap to build.

## Side-by-side comparisons, 2026-12-18

One tool, `node tools/parity/compare-apps.mjs <piece>`, drives v4.9.22 and the new app through the same steps and prints
where they differ. Each piece has a short record with every difference and its reason.

| Piece | What was compared | Result | Record |
| --- | --- | --- | --- |
| Lessons | 17 sections of the 4 built-in lessons: words, formulas, tables, plots, boards, images, callouts | Nothing lost. Chart titles, axis spacing, and a "Pause animation" button differ | [lessons](parity/lessons.md) |
| Quizzes and exercises | 4 quizzes x 6 answer sets (24 runs); the 2 inline exercises: empty, wrong, wrong again, right | Scores and marks identical. One fix: the hint stays after a right answer | [quiz-and-exercises](parity/quiz-and-exercises.md) |
| Calculator and Statistics | 162 calculator cases (9 operations) and 55 statistics cases | Statistics tables identical in 51 of 55. One fix: simplify and expand keep the `=` of an equation. The rest are old-app faults or wording | [calculator-and-statistics](parity/calculator-and-statistics.md) |
| Editor Insert buttons | The text each of the 29 buttons writes, read from the old app | 24 now identical. Fixes: plot form lacked x/y labels, y range and height; plot height was ignored | [editor-inserts](parity/editor-inserts.md) |
| Student copy and slide deck | Both exports of the 4 lessons, every slide and section | Student copies match. Decks: same headings in order; where a slide ends differs on purpose | [exports](parity/exports.md) |
| Printing | The 4 lessons printed to PDF; a lesson with every author print block | Same page starts and block behaviour | [print](parity/print.md) |
| Saved data | Everything the old app saves, read back; broken data in every key | All read back; broken data does not stop the app | [saved-data](parity/saved-data.md) |
| Editor actions | New lesson, add, move and delete sections, four question types, save, reload, reopen, save again, export, delete | Same results. Only the save message wording and a placeholder first section differ | [editor-actions-and-imported](parity/editor-actions-and-imported.md) |
| Imported lessons | The four built-in lessons exported by v4.9.22 and imported into both apps: 17 sections, 12 quiz runs | Quizzes identical. 11 sections identical; the other 6 differ as the built-in ones do | [editor-actions-and-imported](parity/editor-actions-and-imported.md) |
| Hand-written lesson | One lesson with every block the Insert bar writes, explorations, exercise, plot, table, image, four ways to write math and a quiz: 34 sections | 31 identical, quiz identical. One fix: a missing video file is reported again. Two charts differ in axis spacing | [handwritten-lesson](parity/handwritten-lesson.md) |
| Keys, phone, rotation | Arrow keys, Escape, Enter, Ctrl+Enter, phone menu, math keyboard, rotation | Same, except the new phone menu closes after a tap and the old one does not | [keys-and-phone](parity/keys-and-phone.md) |

Differences that are faults of v4.9.22 or only wording are left as they are and written in each record.

## Method and limits

Both apps were driven side by side in headless Chromium (desktop size). The legacy file was served
unchanged from memory with its libraries from their CDNs, several without a fixed version. This
was not a full run of the [manual checklist](manual-checklists/mathlesson-v4.9.22-parity.md):
phone-size layouts, rotation and touch were not compared, and not every control was operated in
every state.

## Gaps to build

| # | v4.9.22 | React app today | How found |
| --- | --- | --- | --- |
| G1 | The browser's own Print (Ctrl+P) prints every section, with the chosen print preset | **Built 2026-12-15** for the keyboard shortcut (`printKey.test.tsx`, `print.e2e.ts`). The browser's Print menu still prints only the screen: it cannot wait for charts to draw | Compared |
| G2 | Code editor (CodeMirror) with syntax highlighting and line numbers for section HTML and block code | **Built 2026-12-17**: CodeMirror 5.65.16 with the material-darker theme, as in v4.9.22 (`CodeArea.test.tsx`, `editor.e2e.ts`) | Compared |
| G3 | Calculator "LaTeX" gives the LaTeX source | **Built 2026-12-15** (`calculate.test.ts`) | Compared |
| G4 | Calculator "Substitute" with no substitutions still evaluates; "Simplify" ignores the substitutions field | **Built 2026-12-15** (`calculate.test.ts`). math.js, the engine v4.9.22 used for Evaluate, Simplify and Substitute, was added 2026-12-16 | Compared |
| G5 | Statistics shows the raw result as JSON under the table | **Built 2026-12-15** (`StatisticsPanel.test.tsx`): operation, parameters as typed and the table's values. The normalized parameters v4.9.22 listed, such as the binomial variance, were added 2026-12-16 | Compared |
| G6 | Escape, or a click outside, closes the editor | **Built 2026-12-15** (`editor.test.tsx`): Escape returns to the section being edited. There is no "outside" to click on a page | Source |
| G7 | Downloads are named `Title.v4.9.22.html` (student) and `title.reveal.html` (deck) | **Built 2026-12-15** (`importExport.test.ts`, `student.e2e.ts`, `deck.e2e.ts`), with this app's version number | Compared |
| G8 | The Stress Test Runner page has "My Notes" | **Built 2026-12-15** (`devPanels.test.tsx`), kept per lesson | Compared |
| G9 | "My Notes" opens and closes | **Built 2026-12-15** (`SectionNotes.test.tsx`). It starts open, where v4.9.22 started closed: the notes page is part of the approved design | Inventory |
| G10 | All quiz questions on one deck slide | **Built 2026-12-15** (`slides.test.ts`) | Inventory |
| G11 | "Scan Active Lesson" in the three planners | **Built 2026-12-15** (`print.test.tsx`). Plans were already current; the button reports and opens them | Compared |
| G12 | "Rebuild Section HTML" in the structured builder | **Built 2026-12-15** (`editorBlocks.test.tsx`) | Inventory |
| G13 | Rotate-your-phone hint with "Dismiss" | **Built 2026-12-15** (`RotateHint.test.tsx`); not tried on a real phone | Inventory |
| G14 | Saved progress, notes, quiz answers and imported lessons (`ml_*` keys) | **Built 2026-12-15** (`legacyData.test.ts`, `storageKeys.test.tsx`). Also checked by hand: a note, done and visited marks and two quiz answers made in the v4.9.22 file appeared in the offline build (scores, student copies and imported lessons only in tests). Works only where the two share storage | Inventory |
| G15 | Narration from another website | **Built 2026-12-15** (`Narration.test.tsx`): https only, contacted on Play. Not tried against a real site | Inventory |
| G16 | 3D surface zoom, hover values, contours, numbered axes | **Built 2026-12-15** (`Surface.test.tsx`). Drawn by the app, not Plotly; pinch not tried on a real phone | Inventory |
| G17 | Lesson JavaScript (tables, charts, boards) | **Built 2026-12-16**, in a sandboxed frame (ADR-0037; `e2e/sandbox.e2e.ts`), including exploration formulas and a chart's own event handlers. **Changed 2026-12-17** (ADR-0038): scripts run in the page as in v4.9.22, with the full Plotly (`e2e/lesson-scripts.e2e.ts`) | Test |
| G18 | Where a slide deck splits a section | **Built 2026-12-16** (`slides.test.ts`); the demo lesson's two decks then had the same 23 slides, paged through in both | Compared |

"Compared" was seen in both running apps. "Source" was read in the legacy source and checked against
the React source. "Inventory" comes from the [control inventory](../migration/control-inventory.md)
and was not re-run.

Lesson HTML is shown as written since 2026-12-17 (`e2e/lesson-scripts.e2e.ts`).

The browser's Print menu prints the whole lesson since 2026-12-17, once the page has had a moment to
prepare (`e2e/print.e2e.ts`).

Lessons use the web since 2026-12-18 (pictures, fetched data, embedded pages, forms; ADR-0038;
`e2e/lesson-scripts.e2e.ts`, against a stubbed address, not the real internet).

Usage statistics keep typed text and file names since 2026-12-18 (`src/telemetry/start.test.tsx`).

Still open (2026-12-18): a control-by-control comparison in every state is not done.

## Same

| What | Compared |
| --- | --- |
| The four built-in lessons | Both list them |
| Quiz submitted empty | Score, verdict, per-question badges and feedback text |
| Statistics | Every value of the descriptive, distribution, regression and life-table results on the default data (one exception below); seeded normal, exponential and Poisson simulations |
| Calculator operations | The same nine are offered |
| Importing lesson files (2026-12-16) | The same file twice, the same title with new text, broken JSON, missing sections or title, a list of lessons, a good and a broken file together: the same ones are imported, skipped and refused. v4.9.22 also imports a lesson with no sections, after an error alert |
| Student copy of the demo lesson, first screen (2026-12-16) | Same headings, formula count and study controls. The 3D surface is drawn by Plotly since 2026-12-17 |
| Narration, audio and video (2026-12-16) | The demo lesson's media section, and an imported lesson with narration and a video. The app uses the browser's audio controls, and shows no narration bar for a lesson without narration |
| Phone size, iPhone 13 emulation (2026-12-16) | Every drawer entry of v4.9.22 has a counterpart (the two authoring panels are the editor's block editing, see the control inventory); Calculator, Statistics, editor and exports pages do not scroll sideways |
| Later sections of the two student copies (2026-12-16) | Same headings, table, geometry boards and diagrams; a dragged board point moves in both |
| Answer checking | Earlier, ADR-0019 |

## Differences that are not gaps

These are places where v4.9.22 is wrong. They are not reproduced.

- A gamma simulation in v4.9.22 ignores its seed, so it cannot repeat; React's does.
- A binomial simulation in v4.9.22 draws only as many samples as the number of trials (10).
- `solve (x^2-1)/(x-1)` gives 1 and -1 in v4.9.22; 1 is not a solution.
- The editor's "reset window" and "maximize" buttons are hidden by the legacy file's own style sheet.

## Not run on a real phone

No real iPhone was used. Touch and rotation were tried in Chromium at iPhone size, and the online checks also run
the Safari engine (WebKit) in emulation. Emulation is not a phone.

## Control inventory, 2026-12-18

Method: both apps opened in headless Chromium at desktop size (legacy from `file://`, React from `dist-offline`); every
button, select, input, textarea, link and label was read from each visible panel reached through the sidebar
(130 labels in v4.9.22, 131 in the React app). Every legacy label with no same-named control was then looked up in the
React source and, where it was unclear, read in code.

Result: **one control had no counterpart and was built** (the Insert bar's "σ Stats Block", now "Statistics block").
Everything else maps to a renamed or relocated control:

| v4.9.22 | React app |
| --- | --- |
| Toggle dark/light theme, Cycle sidebar layout, Toggle wide content mode | Theme button and the View menu (sidebar modes, Wide content) |
| Calculator "Insert inline/display math, worked step, callout" and Statistics "Insert reusable stats block/result callout" | The same inserts in the Calculator and Statistics panels |
| Edit selected block / Apply block edit | "Block source" in block mode (applies as you type) and "Apply block record" |
| Load Active Lesson, Save Draft, Preview Draft | "Edit a copy of this lesson", "Save and preview", "Export draft" |
| ① Sections ② Quiz ③ Code Blocks ④ Settings (audio source and label) | The same four areas in one editor |
| Copy/Download Prompt v1.5 | Copy/Download prompt (current version) |
| Reveal Planner, Print/PDF Planner, Lesson Planner | "Print and exports", the planners |

Limits: only what the sidebar reaches, in its first state. Not compared: states (empty, error, locked), keyboard
shortcuts, touch and rotation, controls that appear only after an action, or what each control does when pressed
beyond what earlier records (G1-G18) cover. The comparisons above went on to cover states, keys, touch size and
rotation.
