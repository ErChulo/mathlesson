# ADR-0027: Authoring guide, prompt v1.6 and lesson planner

Date: 2026-12-12. Status: accepted.

## Decision

The guide is written for this app, not copied: much of the v4.9.22 text describes behavior that is gone (lesson JavaScript, CodeMirror, the dev panels).

The lesson generator prompt is v4.9.22's v1.5 with one change of substance, published as v1.6 as its own version rule requires: no `plots` functions or scripts, and exploration widgets are described. A test holds its example to what the app can draw.

The lesson planner keeps the v4.9.22 roles, density and suggested edits. Its diagnostics use the player's own readers, so a problem it reports is one the learner would meet. A test requires none for any built-in lesson.

## What differs from v4.9.22

- Older prompt versions are not kept in the app; they are in `legacy/`.
- A section's role comes from its visible text and blocks. v4.9.22 searched the HTML, so a class name such as `quiz-meta` made a section "Practice".
- Counts come from the parsed document, so a wrapper and what it wraps count once.
- There are no separate schema-migration reports beyond the import diagnostics.

## Update, 2026-12-17

Lesson JavaScript runs in the page (ADR-0038), so prompt v1.9 drops every limit v1.6 to v1.8 placed on
generated scripts and keeps their examples.
