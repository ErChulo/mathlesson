# Quizzes and practice exercises, side by side (2026-12-18)

Tool: `node tools/parity/compare-apps.mjs quiz` and `node tools/parity/compare-apps.mjs exercises`.

## Quizzes

All four lessons, each answered six ways: nothing answered, all right, all wrong, a number rounded to 3 digits, a number
off by 1 %, and a number off by 10 %. That is 24 runs in each app.

Result: the score line (percent, count, verdict) and the right/wrong/no-answer mark on every question are identical in
all 24 runs.

Differences that stay:

- The old app cuts one feedback message short where it contains `<template>` in backticks (demo question 3). The new app
  shows the whole message.
- Formulas in feedback are drawn properly in the new app. The old app shows some of them as raw text such as
  `(e^{ipi} = cospi ...)`.
- The new app writes the expected answer as a drawn formula next to its text.

## Practice exercises in the lessons

Only the Demo lesson has them (2). Each got: empty, wrong, wrong again, right.

Result: the message after every try, when the hint shows, and the lock after a right answer are identical, except:

- Fixed: the old app keeps the hint on screen once it appeared, even after a right answer. The new app hid it. Now it
  stays (test: `ExerciseBlock.test.tsx`, "keeps the hint on screen once it has appeared").
- Stays: on an empty answer the old app says nothing. The new app says "Enter an answer first." That is better, so it
  stays.
