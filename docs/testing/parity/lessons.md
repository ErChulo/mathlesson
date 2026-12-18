# The four built-in lessons, side by side (2026-12-18)

Tool: `node tools/parity/compare-apps.mjs lessons`. It opens v4.9.22 and the new app in a browser, goes through every
section of every built-in lesson (17 sections), brings each figure into view, and compares the words on the page and how
many formulas, tables, plots, boards, images, videos and callouts there are.

Result: nothing is lost.

- 9 of 17 sections have exactly the same words and the same number of every kind of thing.
- The other 8 differ only in these ways:
  - 5 charts in the new app have a title inside the chart (for example "Mortality rate by age"). The old app has only the
    label above the chart.
  - Axis numbers sit at different spacing on some plots (the plot library chooses by chart width).
  - The new app has an extra "Pause animation" button on the live canvas demo.
  - The diagram section: in this run the old app drew its own backup picture of the flowchart (its web library did not
    load), so its words are in another order. The lesson text of both is identical (a test checks that).
- The lesson data itself (titles, section text, quiz questions) was already tested to be identical, except two strings
  the new app corrects (`src/lessons/builtin.test.ts`).
