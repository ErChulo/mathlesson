# Editor actions and imported lessons, compared with v4.9.22 (2026-12-18)

Tool: `node tools/parity/compare-apps.mjs editor` and `... imported`. Both need a network (the old file loads libraries
from the web) and a built `dist-offline`.

## Editor actions (`tools/parity/pieces/editor.mjs`)

The same steps in both apps: new lesson, title, three sections, move the third up, delete the first, four questions
(multiple choice, true or false, math, free response), save, reload the page, open the saved lesson, change the title,
save again, export the draft, delete the lesson.

18 values compared. 11 are identical:

- The order of sections after adding, moving and deleting.
- The number of questions, before saving and after reopening.
- The sections after reopening, and the saved lesson surviving a reload.
- A second save updates the same lesson and makes no copy.
- The export file name (`Edited_Lesson_v2.json`).
- The exported sections: labels and HTML.
- The exported questions: stem, options, answer and feedback of the first three.
- The delete question: `Delete "Edited Lesson v2"? This cannot be undone.`

| Difference | Reason |
| --- | --- |
| Save message: "Saved ✓" in v4.9.22, "Saved." in the new app | Wording only |
| A new lesson starts with one placeholder section in the new app, and with none in v4.9.22 | Redesign: an empty lesson cannot be previewed or saved. The test fills that section first |
| A free-response question exports `answer: 0` in v4.9.22, and no answer in the new app | The old value is never used: free answers are not graded |
| The old list of saved lessons also shows the built-in lesson with a star | Old app's list; the new app lists only the lessons you made |

No loss of function found.

## An imported lesson (`tools/parity/pieces/imported.mjs`)

The four built-in lessons were exported from v4.9.22 (`tools/parity/fixtures/lessons/`), then imported into both apps.
Compared: all 17 sections as drawn, and each quiz with right answers, wrong answers and no answers (12 runs).

- **Quizzes: all 12 runs identical** (score, mark of each question).
- **Sections: 11 of 17 identical.** The other 6 differ as the built-in lessons did (see [lessons](lessons.md)): chart
  titles and axis spacing, a "Pause animation" button, and one extra table.
- The extra table: a table that the lesson computes (`arquero`) is drawn in the new app. v4.9.22 draws its placeholder
  text only ("How it works"). This is the new app doing more.

No loss of function found.
