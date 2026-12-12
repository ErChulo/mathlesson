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
