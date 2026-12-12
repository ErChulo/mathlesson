# MathLesson

React migration of legacy v4.9.22. Platform RC (gates G0–G7b, section 6 of
`docs/audit/2026-12-04-software-audit.md`) is done and tagged v0.2.0-rc.1. The
current goal is learner-complete feature migration, gates M1–M7: lesson schema,
lesson player, answer checker, MathLive, quiz, JSXGraph, import/export. The user confirmed
authoring, print, and student/Reveal export (M8+) on 2026-12-12: everything is migrated, in
the order in `docs/migration/remaining-features.md`.

## Hard rules

- Never edit legacy/ or analysis/. Production code never imports them.
- One gate = one branch = one PR. Delete the branch after merge.
- Test first: for every bug or security finding, write a failing test, show it fail, then fix.
  Required regression tests: the 4 SVG payloads (S1) and the lesson-switch section-memory bug (B1).
- Every PR must pass `npm run check`. Do not lower any threshold to make a check pass.
- Pin exact versions. Build tools go in devDependencies.
- Parity means BEHAVIORAL parity, not visual parity. Visual redesign is allowed and expected.
- Do not claim "hardened", "done", or "parity" in docs unless a test proves it.
- Node: Node >=25 has a built-in localStorage that hides jsdom's. `src/test/setup.ts`
  works around it. Tests must pass on Node 22 AND Node 26.

## Gate order

CI comes first, which differs from the audit's order:

G3 CI → G0 decisions → G1 security → G2 correctness → G4 e2e → G5 design system → G6 perf budget → G7 release tag.

Feature gates follow G7b: M1 schema → M2 player → M3 checker → M4 MathLive → M5 quiz →
M6 JSXGraph → M7 import/export.

The plan approved after this order adds gate GB (build targets: offline single file
and web) between G0 and G1.
