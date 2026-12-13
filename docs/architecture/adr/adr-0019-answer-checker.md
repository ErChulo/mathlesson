# ADR-0019: A small answer checker instead of a computer algebra system

Date: 2026-12-12. Status: accepted.

## Context

v4.9.22 grades math answers with the Compute Engine, loaded from a CDN. Both delivery targets must work from bundled code (ADR-0012), under a CSP without `unsafe-eval` (ADR-0015), inside the size budget.

## Decision

`src/quiz/` parses the LaTeX and ASCII math that answers use into a function, with no dependency and no execution of answer text. Answers without variables are compared as numbers (1e-6, or 1e-4 for `numeric` questions). Answers with variables are compared at fixed sample points.

## Differences from v4.9.22

- Braces are no longer removed before comparing. v4.9.22 treated `\frac{1}{23}` and `\frac{12}{3}` as the same text.
- Words of three or more letters are compared as text, never as products of letters.
- A true/false answer that is neither is not gradeable (v4.9.22 read any other text as true).

## Limits

- No complex numbers, matrices, sets, intervals, integrals, sums or units. Such an answer matches only the same text, an alternative answer or an answer pattern.
- Factorials are compared only for whole numbers, not for variables.
- Sampling is not a proof: two functions that agree at every sample point are accepted.

Tests: `src/quiz/grade.test.ts`. The table states intended behavior; it was not produced by running the Compute Engine, so parity with it is not claimed.

## Amendment, 2026-12-13: a side-by-side comparison

`node tools/parity/compare-grading.mjs` ran both checkers on 126 answers. The first run showed answers that v4.9.22 accepted and the new checker rejected, several of them in forms a math field writes. They are now accepted: other spellings (`\lbrack`, `\gt`, `\imaginaryI`, spaces, thousands separators, `1e3`, a trailing full stop), tuples, sets in any order, intervals, reversed inequalities, percentages, `\log_2` and `\binom`. This replaces "sets, intervals" in the limits above: their parts are compared one by one.

The same run found that `1\,000` was read as 1 × 000, so it was accepted for 0. Fixed.

Still different: v4.9.22 accepted `\sqrt{-1}` for `i` (complex numbers stay out) and any rearrangement of a word's letters. The new checker accepts some correct forms that v4.9.22 rejected, such as `(x-1)(x+1)` for `x^2-1`.

## Amendment, 2026-12-13: notation that was misread

A second comparison with more spellings found answers graded wrongly. Accepted by mistake: `1½` for `½` (read as 1 × ½), `sin⁻¹ x` for `1 / sin x`, `2 3` for `6`. Rejected by mistake: mixed numbers, `sin⁻¹`/`cos⁻¹`/`tan⁻¹`, a term times `|x|` or `+ |x|`, `1 000`, `5.`, `x²`, `√x`, `∞`, `±`, `1e-3`. All are fixed and in the corpus. Two other numbers with only a space between them match nothing: v4.9.22 joined them into one number.

