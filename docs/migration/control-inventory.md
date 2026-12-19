# Control inventory: v4.9.22 and the React app

Date: 2026-12-13, against v0.4.0-rc.4.

## Method and limits

The legacy file was loaded unchanged (served from memory) in headless Chromium, every sidebar panel was opened, and each button, field and menu was recorded. Shortcuts and behavior without a visible control were searched for in its source. Each entry was then looked up in the React app's source.

"Present" means the control exists. It does not mean it behaves the same: only answer checking has been compared side by side (ADR-0019). Controls that appear only in states the walk did not reach may not be listed.

Status: **Present**, **Different** (there, but not the same way), **Missing** (not there, and never decided), **Dropped** (left out by a recorded decision).

Superseded on 2026-12-15 by the [parity record](../testing/parity-record.md), which lists the open gaps.

## Missing

| # | Legacy control | Where |
| --- | --- | --- |
| 1 | "Clear saved state" button | Student copy. **Added after v0.4.0-rc.4** |
| 2 | Enter in a math answer submits the quiz | Student copy. **Added after v0.4.0-rc.4** |
| 3 | A link to one section (`file.html#section-id`) | Student copy. **Added after v0.4.0-rc.4** |
| 4 | Ctrl+Enter or Cmd+Enter runs the calculator | Calculator. **Added after v0.4.0-rc.4** |
| 5 | "Clear" button for a section's notes (the text can still be deleted by hand) | Every section. **Added after v0.4.0-rc.4** |
| 6 | Filter a section's blocks by type (Mermaid, Plotly, JSXGraph, ...) | Editor, Code Blocks tab. **Added after v0.4.0-rc.4** |
| 7 | "Validate" a block's code | Editor, Code Blocks tab. **Added after v0.4.0-rc.4** |
| 8 | "Insert example" into a block | Editor, Code Blocks tab. **Added after v0.4.0-rc.4** |
| 9 | "Copy" a block's code (it can be selected and copied by hand) | Editor, Code Blocks tab. **Added after v0.4.0-rc.4** |
| 10 | Progress ring and "N sections read, M completed" summary | Table of contents. **Added after v0.4.0-rc.4** |
| 11 | UX Stats dashboard: pill button and Shift+T (labelled development-only) | Everywhere. **Added after v0.4.0-rc.4** |
| 12 | "Active Tool Adapters" table (labelled diagnostic only) | Reveal planner. **Added after v0.4.0-rc.4** |
| 13 | Buttons that jump between the editor, guide and planners (the sidebar reaches each) | Planner and editor panels. **Added after v0.4.0-rc.4** |

## Different

| Legacy control | In the React app |
| --- | --- |
| Print button in the top bar | Advanced panels, Print and Exports. **Added: a Print button in the top bar opens the print view, after v0.4.0-rc.4** |
| Notes section that opens and closes | Always open |
| Audio pill in the top bar | Narration player above the section |
| Lesson select, hamburger, quick import | Lesson select, Menu button, "Import lesson" |
| Quiz "Retake" | "Reset quiz". **Added, after v0.4.0-rc.4** |
| Quiz score ring and compact score bar | Percentage and "Back to score". **Added, after v0.4.0-rc.4** |
| Arrow up and down change section | Only left and right. **Added, after v0.4.0-rc.4** |
| Calculator "Substitute values" operation | The substitutions field applies to every operation. **Added, after v0.4.0-rc.4** |
| Editor "Simple Edit" and "Advanced Blocks" | "Edit whole section" and "Edit by block" |
| Structured builder: block type and title fields, "Add paragraph", "Add math", "Rebuild Section HTML" | "Edit by block" (source, move, duplicate, delete) and the Insert list. **Added: block record fields, "Add paragraph", "Add math", after v0.4.0-rc.4** |
| Author workspace: load, save draft, preview draft | Lesson editor: pick a lesson, Save, "Save and preview" |
| Export student copy or deck from the editor, including an unsaved draft | Save first, then Print and Exports. **Added, after v0.4.0-rc.4** |
| "Scan Active Lesson" in the three planners | Plans are built without a button |
| Export diagnostics pop-up, and a diagnostics slide in the deck | "Slide plan by section" and "Print advice by section"; nothing added to the deck. **Added: list after a download, and the slide, after v0.4.0-rc.4** |
| All quiz questions on one slide | One slide per question |
| Editor window: reset and maximize | The editor is a page, not a window |
| Authoring prompt v1.5 | Prompt v1.8 |

### Found later by the side-by-side comparison (2026-12-18)

This inventory read control names. It missed fields inside a control's form: the plot form of the Insert bar had no x
label, y label, y range or height. Those were added (`docs/testing/parity/editor-inserts.md`). Where each control sits
and what it writes was then compared for the Insert bar, the Calculator, Statistics, the quiz and the exercises; see
`docs/testing/parity-record.md`.

### Still different (2026-12-18)

- Placement and naming, from the approved redesign: narration player above the section, not a top-bar pill; "Menu" and "Import lesson"; "Edit whole section" and "Edit by block"; the editor is a page, not a window with reset and maximize.

Closed since this list was written: "Scan Active Lesson" and "Rebuild section HTML" (rc.12); one slide for the whole quiz (rc.12); lesson code, charts and tables as v4.9.22 ran them (ADR-0038); the generator prompt (v1.9, now with the same permissions); usage statistics keep typed text (120 characters) and file names (2026-12-18, `src/telemetry/start.test.tsx`).

## Dropped

| Legacy control | Decision |
| --- | --- |
| Rotate-your-phone hint and "Dismiss" | `remaining-features.md` |
| Stress Test Runner: copy and clear log | `remaining-features.md`. **Added after all, after v0.4.0-rc.4** |
| Development assets: roadmap copy, download, preview | `remaining-features.md` (the prompt is in the Authoring guide). **Added after all, after v0.4.0-rc.4** |

## Present

| Area | Controls |
| --- | --- |
| Shell | Lesson select (four built-in lessons), section list, sidebar expanded, collapsed and hidden, wide content, light and dark theme, Advanced panels disclosure |
| Section | Mark as done, My notes, exercise field with "Check" and hint, exploration sliders, demo audio play and stop |
| Quiz | Multiple choice, true/false, math and free response; submit, reset, review answers, expected answer after a wrong math answer |
| Calculator | Input, operation, variable, substitutions, run, clear, five examples, four insert buttons |
| Statistics | Operation, distribution, parameters, data, run, clear, five examples, insert statistics block, insert result callout |
| Editor | Title, pick a lesson, new, save, preview, delete; add, move and delete sections and questions; question type, stem, options, correct answer, numeric, hint, feedback; narration address and label |
| Editor inserts | Seven callouts, Arquero table, display math, five grids, 2D and 3D plot, exercise, Mermaid, JSXGraph, video, statistics (from the Statistics panel), page break, slide break, keep together, allow split, graph page, landscape, SVG |
| Files | Import lesson, export lesson and export draft, delete imported lesson, clear saved data |
| Print and export | Print preset (portrait, landscape, compact), print, advice by section, student copy, slide deck, slide plan |
| Guide and planner | Copy and download the prompt, open the full prompt, lesson plan by section |
