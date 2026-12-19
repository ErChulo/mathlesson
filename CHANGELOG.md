# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Gate numbers refer to section 6 of [the 2026-12-04 audit](docs/audit/2026-12-04-software-audit.md). GB (build targets and CSP) was added between G0 and G1.

## [Unreleased]

## [0.4.0-rc.16] - 2026-12-18

Eighteenth release candidate. Three more side-by-side comparisons with v4.9.22: the editor's actions, lessons exported by v4.9.22 and imported, and a hand-written lesson with every block type. Results are in [the parity record](docs/testing/parity-record.md). No real phone was used.

### Fixed

- A lesson video that cannot load is reported again, also when the author set `preload="none"`. The new app now starts loading each video, as v4.9.22 did.

### Added

- `tools/parity/pieces/editor.mjs` and `imported.mjs`, and the lessons in `tools/parity/fixtures/lessons/`.

## [0.4.0-rc.15] - 2026-12-18

Seventeenth release candidate. The new app was compared with v4.9.22 side by side in eight areas: lessons, quizzes and exercises, Calculator and Statistics, editor inserts, student copies and slide decks, printing, saved data, and keys and phone size. The results and every remaining difference are in [the parity record](docs/testing/parity-record.md). No real phone was used.

### Fixed

- An exercise hint stays on screen after a right answer, as in v4.9.22.
- Simplify and expand in the Calculator keep the equals sign of an equation (`x^2-4=0` gives `-4+x^2=0`).
- The plot form in the Insert bar has the x label, y label (2D), y range (3D) and height that v4.9.22's form had. A plot's height now sets its drawn size.
- The Insert buttons write the same text as v4.9.22's, except the three-column grid (its old formula was broken) and the code boards (board code is not run).
- The statistics block carries its title (`data-stat-title`), as in v4.9.22.

### Added

- `tools/parity/compare-apps.mjs`: runs v4.9.22 and the new app through the same steps and prints where they differ. Records are in `docs/testing/parity/`.

### Changed

- The docs no longer have "needs a person" sections; one line says no real phone was used.

## [0.4.0-rc.14] - 2026-12-18

Sixteenth release candidate for testing. Parity is not claimed: [what was compared](docs/testing/parity-record.md) is recorded (now including every control reachable from the sidebar), and nothing was tried on a real iPhone. A single-file download is attached to the GitHub release.

### Added

- Lessons can use the owner's actuarial notation components (`actuarial-symbols` 1.2.0, ADR-0039): write `<act-annuity x="x" n="n" due>` or `<act-math>\Ax{\termxn}</act-math>` in a section. The library loads only for a section that uses it. A lesson that uses them shows nothing useful in v4.9.22.
- Insert bar: "Actuarial symbol (IAN)" (any element, its fields, a live preview) and "Actuarial macro (IAN)" (a searchable list). Symbols go inside the sentence, and are given an accessible name. The Code Blocks tab lists them. Lesson prompt v1.10.

- Students can answer in actuarial notation (ADR-0040). An exercise (`data-notation="ian"`) or quiz math question (`"notation": "ian"`) gets an Actuarial tab on the math keyboard, draws the entry as notation beneath the field, and is graded as a symbol (`{}_{5}p_{x}` equals `_5 p_x`, not `{}_{4}p_{x}`). Authors tick "Answer is actuarial notation" in the question editor or the exercise form. Lesson prompt v1.11.
- Actuarial answers can hold a roof over a joint status, a bar, and precedence numbers above or below a status (ADR-0041). A second keyboard tab, Roof and precedence, builds them; the author writes them as `\overanglebracket{\firsttop{x}y}` in the status. Lesson prompt v1.12.
- Insert bar: "Statistics block" (a descriptive summary of 1, 2, 3, 5, 8, 13, 21, ready to edit), the v4.9.22 editor's "σ Stats Block" button. Found by comparing every control of v4.9.22 with the app ([parity record](docs/testing/parity-record.md), 2026-12-18).

### Changed

- Decision (ADR-0042): the app and its libraries stay bundled. Scripts, styles and fonts are never loaded from the web, on either target; a test fails if the policy ever allows it. A lesson that loads its own library from a CDN does not get it.

### Fixed

- The answer form for an actuarial question no longer offers what no student can match: the outer prefix, and the angle, roof and precedence elements on their own.
- The actuarial keyboard keys are named in words for a screen reader ("p: survival probability"), not by their TeX (`p_{#?}`).
- Insert at the cursor in the lesson editor put the block at the end of the section once CodeMirror had loaded, because its hidden textarea does not report the cursor.

## [0.4.0-rc.13] - 2026-12-17

Fifteenth release candidate for testing. Parity is not claimed: [what was compared](docs/testing/parity-record.md) is recorded, and nothing was tried on a real iPhone. A single-file download is attached to the GitHub release.

### Changed

- A lesson's own JavaScript now runs in the app's page, with the full Plotly, as in v4.9.22, instead of in a sandboxed frame. A lesson can therefore reach what the page can reach (ADR-0038, replacing ADR-0037 for this).
- Lesson HTML is shown as written: its own styles, buttons, inputs, canvases, `onclick` handlers and `javascript:` links work. A plain `<script>` tag in the HTML does not run, as in v4.9.22.
- The lesson editor is CodeMirror 5.65.16, as in v4.9.22, replacing our own small editor.
- The lesson-generator prompt is v1.9 and the Authoring guide no longer says lessons cannot run scripts.

### Added

- File → Print in the browser prints the whole lesson, with every chart, diagram and board drawn, after a short preparation in the background. Printing in the first seconds after opening a lesson can leave charts out; Ctrl+P is not affected.

## [0.4.0-rc.12] - 2026-12-16

Fourteenth release candidate for testing: the features of v4.9.22 that were still missing or reduced. Parity is not claimed: [what was compared](docs/testing/parity-record.md) is recorded, and nothing was tried on a real iPhone. The single file is now about 12.6 MB. A single-file download is attached to the GitHub release.

### Added

- A lesson's own JavaScript for tables, charts and boards runs, in a sandboxed frame that cannot reach your lessons, notes or answers and has no network. For this the security policy now allows `'unsafe-eval'` (ADR-0037). This includes the formula of an exploration with sliders, and a chart's own click and hover handlers.
- Progress, notes, quiz answers and imported lessons saved in v4.9.22 are copied into the app on the first start, where the browser shares storage between the two. The old data is left as it was (ADR-0036).
- The 3D surface zooms (wheel, pinch, + and −), tells the values under the pointer, and draws contour lines and numbered axes, as v4.9.22 did.
- Narration kept on another website (https) plays again, as in v4.9.22. The site is contacted only when you press Play, and its name is shown (ADR-0035).
- The lesson editor shows line numbers, colors HTML, LaTeX and code, matches brackets and indents with Tab, as v4.9.22 did with CodeMirror. It is a small editor of our own: CodeMirror does not fit the size limit.
- "My notes" opens and closes on a wide screen, and a math answer field on an upright phone suggests turning it, with "Dismiss", as in v4.9.22.
- "Scan Active Lesson" in the three planners and "Rebuild section HTML" in block editing, as in v4.9.22.
- A slide deck puts the whole quiz on one slide, as v4.9.22 did.
- Escape closes the lesson editor, and the stress test page has "My Notes", as in v4.9.22.
- A downloaded student copy is named `Title.v<version>.html` and a slide deck `title.reveal.html`, as v4.9.22 named them.
- Statistics shows the raw result as JSON under the table, as v4.9.22 did, with the normalized parameters for distributions and simulations.
- Ctrl+P (Cmd+P) prints the whole lesson, as in v4.9.22: every section is laid out, then the print dialog opens. The browser's own Print menu still prints only what is on screen.
- The calculator uses math.js again, as v4.9.22 did: "Evaluate" handles units and matrices, "Simplify" and "Substitute values" show its answers, and the result names the engine used.
- The calculator follows v4.9.22 again: "LaTeX preview" gives the LaTeX source, "Simplify" ignores the substitutions, and "Substitute values" with nothing to put in evaluates the expression.

### Fixed

- A slide deck and the slide planner split a section where v4.9.22 did: inline formulas and callouts count toward a full slide, and a grid layout gets its own slide. The demo lesson's deck now has the same 23 slides.

### Changed

- Hovering a button colors its border only; the outline is for keyboard focus.

## [0.4.0-rc.11] - 2026-12-15

Thirteenth release candidate for testing: a mastery page for students who pass a lesson, and a tooltip on every button. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged. A single-file download is attached to the GitHub release.

### Added

- In a student copy, passing the lesson (every section done and at least 70% on the quiz) opens a mastery page, richer the higher the grade. The student is told the rule on first opening and sees what is left on the contents page and the quiz. It is feedback only: nothing is recorded or sent.
- A tooltip on every button of the app and of student copies, on hover and keyboard focus. Escape closes it. Phones have no hover, so touch shows none, and buttons drawn by the chart, math-input and geometry libraries keep their own.

## [0.4.0-rc.10] - 2026-12-15

Twelfth release candidate for testing: feedback on success and encouragement after a miss. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged. A single-file download is attached to the GitHub release.

### Added

- Feedback on success, scaled to the effort: a tick that draws itself on a section marked done and a closing word when the last one is; a verdict and a seal after a quiz that grow with the grade; encouragement after a wrong answer and after a low score. Motion stops under `prefers-reduced-motion`.

## [0.4.0-rc.9] - 2026-12-14

Eleventh release candidate for testing: the interface is redesigned as an open notebook (ADR-0034). Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged, and the new notes page has not been tried on a real phone. A single-file download is attached to the GitHub release.

### Changed

- New colors and bundled Alegreya fonts. The page sits in a navy cover, sections are tabs, and the layout controls are in a View menu.
- Section notes are on a page that slides over the lesson, or a sheet pulled up from the bottom on a narrow screen. They are always open, and the position is remembered.
- Larger lesson text, accent subheadings, definitions and theorems without boxes, and ruled tables.
- The contents page is a ruled list, quiz questions are no longer boxed, and panels have no label above their title.

### Fixed

- Each diagram had a label and no role, so screen readers could ignore the label.

- Grading read numbers separated by a LaTeX spacing command (`2\,3`, `2\ 3`) as a product, and a mixed number written that way as `1 × ½`.

## [0.4.0-rc.8] - 2026-12-14

Tenth release candidate for testing: fixes to grading, the lesson editor, lesson table and chart code, and student copies. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged. A single-file download is attached to the GitHub release.

### Fixed

- Student copies made from unsaved editor drafts all shared one set of saved progress and quiz answers.
- Lesson table, chart and board code: functions made in a `for (let …)` loop all saw the last value, `var` was block-scoped, `a[i++] += 1` changed the wrong element, and `sort()` ordered text differently from JavaScript.
- The lesson editor could freeze the tab on an unfinished HTML tag with many attributes.
- "Save and preview" lost the editor draft's link to the saved lesson, so the next Save made a second copy.
- The editor could leave you on the wrong panel after deleting the lesson on screen, or previewing a lesson you had visited earlier.
- Grading marked some wrong answers correct: a mixed number (`1½`) was read as `1 × ½`, `sin⁻¹ x` as `1 / sin x`, and `2 3` as `6`.
- Grading rejected correct answers written as mixed numbers, inverse trig powers, sums with `|x|`, `1 000`, `5.`, `x²`, `√x`, `∞`, `±` or `1e-3`.

## [0.4.0-rc.7] - 2026-12-13

Ninth release candidate for testing: charts and geometry boards from a lesson's own code are now drawn. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged. A single-file download is attached to the GitHub release.

### Added

- A lesson's `plots` functions and `text/jsxgraph` board code are drawn in the player, quiz, student copy, slides and print view. The app reads the code; none of it runs ([ADR-0032](docs/architecture/adr/adr-0032-chart-and-board-code.md)).
- "Geometry: board from code" in the editor's Insert list; board code can be edited and validated among the code blocks.
- Lesson generator prompt v1.8 describes chart functions and board code.

### Changed

- On a phone, a chart's legend sits under the plot.

## [0.4.0-rc.6] - 2026-12-13

Eighth release candidate for testing, and the one to test end to end: it adds Arquero table generation. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged. A single-file download is attached to the GitHub release.

### Added

- Arquero tables: `text/arquero` blocks and a lesson's `tables` functions are drawn in the player, student copy, slides and print view. The app reads the script and computes the table itself, so no lesson code runs ([ADR-0031](docs/architecture/adr/adr-0031-table-scripts.md)).
- "Arquero table" in the editor's Insert list, with editing, validation and an example among the code blocks.
- Lesson generator prompt v1.7 describes the Arquero block.

### Changed

- The demo lesson's table shows two decimals and the old caption, as v4.9.22 does.
- Tables keep words and numbers whole and use smaller text on a phone.

## [0.4.0-rc.5] - 2026-12-13

Seventh release candidate for testing. The controls that the [control inventory](docs/migration/control-inventory.md) found missing have been added; that document lists what is still different. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged. A single-file download is attached to the GitHub release.

### Added

- "Development assets" (the v4.9.22 roadmap: copy, download, preview) and "Stress test log" panels.
- Editor: block records (type, title, body), "Add paragraph" and "Add math", and student copy or slide export of an unsaved draft.
- Export diagnostics after a download, and a diagnostics slide at the end of a deck that has layout risks.
- Down and up arrows also move between sections; a "Substitute values" calculator operation; a Print button in the top bar; a score ring, a score bar that stays in view while reviewing, and "Retake".
- UX Stats dashboard (button or Shift+T): frequency, transitions, Markov matrix, insights, events and sessions, kept in the browser; typed text and file names are not recorded.
- Buttons that jump between the lesson editor, planner, print and exports, and the authoring guide.
- A table of the tools a lesson uses, with how each is shown on slides and on paper.
- Lesson editor: code blocks from the whole lesson, filtered by type, with validate, insert example, copy, duplicate, delete and save (the v4.9.22 Code Blocks tab).
- From v4.9.22: in a student copy, "Clear saved state", links to a section (`#section-id`) and Enter to submit from a math answer; Ctrl or Cmd+Enter in the calculator; notes that open and close, count characters and have a Clear button; a progress ring and summary in the table of contents.

### Fixed

- Pressing "Check" with the math keyboard open could act on another button: the page shrank before the click landed.

## [0.4.0-rc.4] - 2026-12-13

Sixth release candidate for testing. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged. A single-file download is attached to the GitHub release.

### Fixed

- Phone menu: opening it no longer puts focus on the lesson dropdown. Reported on an iPhone as the dropdown not responding to taps; confirmed fixed on that phone.

## [0.4.0-rc.3] - 2026-12-13

Fifth release candidate for testing. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged.

### Fixed

- Answers that v4.9.22 accepted are accepted again: tuples with spaces or without parentheses, sets in any order, intervals and inequalities as a math field writes them, percentages, `\log_2`, `\binom`, thousands separators, `1e3`, and a word followed by a full stop (ADR-0019, amendment).
- `1\,000` is no longer read as 0.

## [0.4.0-rc.2] - 2026-12-12

Fourth release candidate for testing. Parity is not claimed; [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md) are unchanged.

### Fixed

- The offline app and exported files no longer log two errors at startup.

## [0.4.0-rc.1] - 2026-12-12

Third release candidate for testing. Every feature on [the roadmap](docs/migration/remaining-features.md) is migrated. Parity is not claimed: see [what has not been run on real hardware](docs/testing/checks-v0.4.0-rc.1.md).

### Added

- Slide deck export: one offline HTML presentation of a lesson, and a slide plan by section (ADR-0030).
- Student copy: one HTML file with a lesson, its quiz and notes, and no authoring tools (ADR-0029).
- Printing a whole lesson, or saving it as PDF, with page presets and advice by section (ADR-0028).
- An authoring guide with the lesson generator prompt (v1.6), and a lesson planner that reports what will not show or cannot be graded (ADR-0027).
- Grid layouts in lessons now show in columns.
- Editing a section block by block, an insert menu with forms for explorations and exercises, and inserting calculator and statistics results into the lesson being edited (ADR-0026).
- The lesson editor: create, copy, edit, save, preview and delete lessons, with their sections, quiz questions and narration (ADR-0025).
- Statistics: descriptive statistics, five distributions, seeded simulation, linear regression and life tables, in a panel and as blocks inside lessons (ADR-0024).
- The calculator: evaluate, simplify, expand, factor, differentiate, integrate, solve and LaTeX preview (ADR-0023).
- Quiz results: "Review answers" and "Back to score".
- Lesson videos get controls and inline playback, and say which file failed to load.
- "Clear saved data" deletes this app's data from the browser, after asking.

### Fixed

- The math keyboard on phones: a fraction key that looks like one, arrow and backspace icons no longer cut off, and the answer field stays above the keyboard.

### Removed

- The "v4.9.22 baseline preserved" label in the top bar.

## [0.3.0-rc.2] - 2026-12-12

Second release candidate for testing. Still not at parity with v4.9.22: see [the parity record](docs/testing/parity-results-v0.3.0-rc.1.md), including the additions at its end.

### Added

- Interactive explorations: 2D curves with sliders, and a rotatable 3D surface drawn as SVG (ADR-0022). A lesson's formula is read as math, never run; formulas using other JavaScript are reported as unavailable.
- The demo lesson's canvas animation, with a pause button. It starts still when reduced motion is set.
- The demo lesson's tone player, and playback of a lesson's narration (`audio.src`: a `data:` URL or a file next to the app). Narration from another site is not loaded.

### Fixed

- On a phone the menu stays open after an import, so the result and any errors can be read.

## [0.3.0-rc.1] - 2026-12-12

Release candidate for testing. Not at parity with v4.9.22: see [the parity record](docs/testing/parity-results-v0.3.0-rc.1.md).

### Changed

- Feature migration (lesson player, MathLive, quiz, import and export) is now in scope, as gates M1 to M7 after G7b.

### Added

- Lesson loader for `mathlesson.lesson.v1` (`src/lessons/`, gate M1): defaults, block classification with an `html-fallback` for unknown markup, unknown properties kept, and the four built-in lessons as data.
- Lesson player (gate M2): the app shows the built-in lessons with section navigation, visited and done marks, notes, a table of contents, typeset math, Mermaid diagrams, the built-in charts and tables, and per-lesson memory under new `mlr_` keys. Lesson HTML is sanitized before it is shown (`src/security/sanitizeLesson.test.ts`). 

- Answer checker (gate M3, `src/quiz/`, ADR-0019). 

- Math answer field and on-screen keyboard (gate M4, MathLive, ADR-0020), and the two inline exercises of the demo lesson, graded by the M3 checker. Not tried on a real iPhone.

- Quiz (gate M5): multiple choice, true or false, math and free response, with feedback, hints, score and reset. Answers are saved per lesson under `mlr_quiz_` keys, including math answers, which v4.9.22 did not save.

- The two geometry boards of the demo lesson (gate M6, JSXGraph, ADR-0021). Inline board code in a lesson is not run.

- Lesson import and JSON export (gate M7): several files at once, duplicates skipped, bad files reported, imported lessons kept in this browser and removable. Lesson code is never run. Lessons imported into v4.9.22 are not carried over (ADR-0018); export them there and import the files here.

- Left and right arrow keys move between sections. Up and down are left to scroll the page, unlike v4.9.22.

### Removed

- The placeholder lessons of the migration shell.

### Fixed

- The answer checker no longer treats `\frac{1}{23}` and `\frac{12}{3}` as the same answer, as v4.9.22 does. Test: `src/quiz/grade.test.ts`.
- Three built-in quiz strings lost their LaTeX delimiters in v4.9.22 (the demo "Euler's identity" stem and feedback, and one annuity stem). Test: `src/lessons/builtin.test.ts`.

## [0.2.0-rc.1] - 2026-12-05

### Added

- **G0:** decisions on delivery targets (ADR-0012), behavioral parity (ADR-0013) and the MIT license (ADR-0014), with `LICENSE`.
- **GB:** web and offline single-file build targets. A Content-Security-Policy for both (ADR-0015), with build checks and a safety-guard lint.
- **G1:** shared allowlist SVG sanitizer with regression tests for the audit's SVG payloads, and safety-guard rules.
- **G2:** a single module for storage keys, a guard rule against key literals, and regression tests for B1 to B3.
- **G3:** CI on Node 22 and Node 26, a runtime dependency audit and a coverage floor.
- **G4:** Playwright tests in Chromium and WebKit, desktop and mobile, on both targets: smoke, axe, payload and screenshot checks.
- **G5:** design tokens (ADR-0016), a token lint, and dark and light themes that follow `prefers-color-scheme`.
- **G6:** size and runtime budgets in `perf-budget.json`, enforced by `npm run bundle:report` and an e2e check.
- **G7b:** third-party license notices in both builds (ADR-0014): `dist/THIRD-PARTY-NOTICES.txt`, the same text inside the offline file, and `npm run notices:check`.

### Changed

- **G1:** Mermaid runs in strict mode.
- **G2:** React storage keys use the `mlr_` prefix. Old `ml_*` keys are not migrated, so saved shell preferences reset once. Fixed the lesson-switch section memory (B1), the storage write inside a state updater (B2) and the effect that re-ran on every render (B3).
- **G3:** build tools moved to `devDependencies`. Node 22 or newer is required.
- **G4:** SVG positioning styles are removed. Shell controls are a labelled group (U1), and the mobile menu button name contains its visible text (U10).
- **G5:** visual redesign: contrast, mobile header and drawer, toggle controls, Mermaid and Plotly theming, heading size and favicon (U2 to U9). Renderer containers clip their paint.
- **G6:** Plotly uses the basic partial bundle (`plotly.js-basic-dist-min`, ADR-0017). KaTeX loads lazily on the web target.

### Removed

- **G6:** Plotly 3D traces (ADR-0017). Map, polar, ternary and smith plots cannot be drawn either.

### Known issues

- **Notices coverage:** the Plotly dependency list can be larger than what the basic bundle uses, and it does not include transitive dependencies. Other code vendored inside package dist files is not covered. `color-normalize` has a borrowed license text. See [ADR-0014](docs/architecture/adr/adr-0014-license-mit.md).
- **N4:** `vitest` and `tinypool` have open advisories. They are development dependencies and are not part of builds. See [dependency-advisories.md](docs/release/dependency-advisories.md).
- **N7:** the CSP blocks the Vercel preview toolbar.
- **N9:** there is no cross-tab sync.
- **N10:** one runtime limit covers both T1 (web) and T2 (offline).
- **Mermaid size in T2:** Mermaid's diagram code is a large part of the offline file (about 2.5 MB). See [perf-budget.md](docs/testing/perf-budget.md).
- **3D:** bringing back 3D plots needs a new ADR.
