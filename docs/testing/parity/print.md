# Printing, side by side (2026-12-18)

Tools: `node tools/parity/compare-apps.mjs print` and `node tools/parity/compare-apps.mjs printblocks`. Both print to a
PDF with Chromium and read the pages back with `pdftotext`.

## The four built-in lessons

Result: every section starts its own page in both apps, in all four lessons, and the same lesson words are printed.
Differences that stay:

- The old print puts the empty "Write your notes here" box, the "Check" and "Play/Stop" buttons and the "UX Stats"
  button on paper. The new print leaves the app's controls off.
- The old print spreads a section over more pages (Bayes 9 pages, new 5). Page count is layout, not content.
- In the Demo lesson a few words differ only because the old print runs words together (`themar`, `augand`) and
  because the old app draws a backup picture of the flowchart when its web library does not load.

## Blocks an author writes

One lesson with a page break, a keep-together block, an allow-split block, a landscape block and a graph page was
imported into both apps and printed.

Result: the same behaviour in both.

- `<hr class="page-break">`: the next paragraph starts a new page.
- Keep together (`avoid-break`): the block that did not fit moves whole to the next page.
- Allow split (`allow-break`): a 60-line block flows over three pages.
- Landscape block (`print-landscape`) and graph page (`print-graph-page`): each starts its own page.

Differences that stay: pages break a line or two earlier in the old print (12 pages against 13 pages with a blank
last page in the old one), and Chromium prints every page upright, so the landscape block is a new page in both but
not a sideways page in either. Landscape output in Safari and Firefox was not tried.
