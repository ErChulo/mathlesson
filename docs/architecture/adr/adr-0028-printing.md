# ADR-0028: Printing goes through a print view

Date: 2026-12-12. Status: accepted.

## Decision

"Prepare print view" draws every section of the selected lesson on screen, in the light theme and at about the page's width. "Print" then opens the browser's dialog. v4.9.22 forced hidden panels to render and printed after a fixed 460 ms, which could catch a chart half drawn; here the reader sees that the page is ready.

The print styles hide the app's controls, start each section on a page and honor the print classes written in lessons. The page preset (portrait, landscape, compact) is an `@page` rule, which the content security policy already allows as an inline style.

## What differs from v4.9.22

- Printing takes two steps.
- Charts keep the size drawn for the page; v4.9.22 set a fixed chart height per preset.
- Choosing Print in the browser menu without a print view prints the open screen without the sidebar and top bar, not the whole lesson.
- Notes and the quiz are not printed (the quiz was not in v4.9.22 either).

A browser test checks a generated PDF for its page count and checks that nothing is wider than the page. Printing from a real Safari or a physical printer is not tested.
