# ADR-0040: Answers In Actuarial Notation

Status: Accepted

Date: 2026-12-18

Decided by: repository owner (asked whether this is "an extension to MathLive"). The approach and scope were chosen with
the owner; the open design points below were taken as recommended (standing instruction).

This is a new feature, not v4.9.22 parity. It builds on ADR-0039.

## Decision

- A student can answer an exercise or a quiz math question in International Actuarial Notation. MathLive is **extended,
  not changed**: its keyboard takes a new tab, and its field still holds TeX. MathLive can only draw TeX, so it cannot
  draw the `act-*` components inside the field; they are drawn beneath it, as a preview of what the entry means.
- It is opt-in per question: `notation: "ian"` (`data-notation="ian"` on an exercise widget). Nothing else changes.
- Such a field gets an **Actuarial tab**, first on the keyboard: the ten letters (A, a, s, E, p, q, ℓ, d, V, W), four
  accents (due, bar, tilde, ring) that wrap the selection, the angle, a two-letter symbol such as (Ia), one key for each
  of the four corners (↙ ↖ ↘ ↗), a mark over or under a status, and x, y, n, t, m, `:` and `(12)`.
  `mathVirtualKeyboard.layouts` is set before the keyboard opens, so the layouts are per press, not global.
- The answer is **compared as a symbol, not as arithmetic** (`src/quiz/ian.ts`, no dependency). Both sides are read into
  `{principal, accent, prefix, ul, ll, ur, lr}`. `{}_{5}p_{x}`, `_5\mathrm{p}_{ x }` and the author's
  `<act-px x="x" t="5">` are one answer. Wrong letter, corner, accent, value or status order (`x:y` is not `y:x`) is wrong.
  Anything unreadable is wrong; nothing throws. Answer text is never executed (ADR-0010).
- The author's answer is the `act-*` element the Insert bar already writes (ADR-0039), in `answer` and `altAnswers`.
  `QuestionEditor` and the Insert bar's exercise form get "Answer is actuarial notation", which swaps the text field for
  the symbol fields. An answer already stored is edited, not replaced by a sample.
- The field reports its LaTeX only. MathLive's second form (ascii-math) is lossy for notation (`A_{x:\overline{n|}}`
  becomes `A_(x:)`), so it is not graded.
- After a wrong quiz answer, "Expected" is the author's symbol drawn by the library, not its markup run into KaTeX.
- Lesson prompt v1.11, pattern 13.

## Spike (Chromium, MathLive 0.111.4, before building)

- `getValue('latex')` keeps what was typed and round-trips `{}^{1}_{x}A_{y}`, `\ddot{a}_{x:\overline{n|}}`, `\bar{A}`,
  `\tilde{A}`, `\mathring{e}`, `{}_{t}p_{x}`, `\left(Ia\right)_{x:\overline{n|}}`, `A_{x:y}` and `A_{\angl{n}}`.
  `\bar` and `\overline` stay distinct, so both are read as the continuous accent.
- A key that inserts `{}^{#?}_{#?}A_{#?}` is serialised sub first, so Tab order is lower-left, upper-left, lower-right,
  which confuses. So there is one key for each corner, several `{}` groups are accepted, and order is normalised.
- Typing after a prefix key works (`{}_5p_x`). `mathVirtualKeyboard.layouts` can be reassigned.
- WebKit could not be launched on the development machine (missing system libraries); it is covered by CI.

## Two-letter symbols

The library draws a two-letter symbol with scripts only through its macros (`\actsymb{\twoletsymb{I}{a}}{x:\angln}`), not
through `act-twolet`, which has no corners. The preview uses the macro. An author's `act-twolet` answer reads as the bare
symbol `(Ia)`; one with scripts is written as `act-symb` with `principal="(Ia)"`.

## Accessible names of the keys

MathLive names a keycap from its `tooltip`, then its `label`, then its TeX. A key with none of the first two would be read
to a screen reader as `A_{#?}`. Every actuarial key therefore has a tooltip in words, and a test
(`keyboardLayouts.test.ts`) fails for a key whose name holds TeX characters. Checked in a real browser, not only in jsdom.

## Out of scope

- Roofs, precedence and the other macros; students typing library macros such as `\Ax{\termxn}`.
- Equality beyond structure: two symbols that mean the same by a convention, written differently, are different.
- A student cannot enter the library's outer prefix, so the answer form does not offer it (an imported answer that has one can never be matched). The form also offers only the letters, the general symbol and the two-letter symbol: an angle, roof or precedence element on its own is not an answer.
- Not tried on a real iPhone or in WebKit by hand. The manual MathLive checklist (ML-001 to ML-009) is still open, so
  MathLive parity is not claimed by this change.
