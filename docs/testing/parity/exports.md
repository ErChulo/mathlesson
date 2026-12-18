# Student copy and slide deck, side by side (2026-12-18)

Tool: `node tools/parity/compare-apps.mjs exports`. It exports the student copy and the slide deck of all four built-in
lessons from both apps, opens each file from disk, pages through every slide, opens every section of every student
copy, and compares headings and how many formulas, tables, plots, boards, images and callouts each holds.

## Student copies (4 lessons, 17 sections)

Result: the same sections, the same number of every kind of thing in each, and text of the same length. The text
differs only in the ways already written down for the lessons (chart titles, axis spacing, the "Pause animation"
button). One more: the old student copy writes the Arquero table as `105 92 94`; the old app itself and the new app
both write `105.00 92.00 94.00`.

## Slide decks (4 lessons, 56 slides)

Result: the headings come in the same order in all four decks. Differences that stay:

- Where a slide ends. The old deck sometimes leaves a heading alone on a slide and puts its table on the next one
  (Bayes: "The four terms"; Calculus: "Key antiderivatives"). The new deck keeps the heading with the block it
  introduces, so Bayes has 15 slides instead of 16 and Calculus 12 instead of 13. This was chosen on purpose
  (`slides.ts`, "headings at its end move on to the block they introduce").
- The new deck draws two things the old one leaves out: the tables the lesson computes (the Arquero table in the Demo
  lesson, the mortality table in Life Annuities) and the formulas inside quiz questions.
- The quiz slide's questions are headings in the new deck. The old deck has one heading, "Quiz".
