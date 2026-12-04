# ADR-0013: Parity Means Behavioral Parity

Status: Accepted

Date: 2026-12-04

Decided by: repository owner (gate G0, audit findings L2 and E5).

Amends: ADR-0004, ADR-0007, `docs/architecture/phased-migration-plan.md`, `docs/architecture/proposed-react-component-tree.md`, `docs/migration/phase-0-audit-summary.md` (UI direction), `docs/tooling/skills-manifest.md`.

## Context

The Phase 0 UI direction was "preserve the current UI first, migrate internals, then redesign only after parity" (`docs/migration/phase-0-audit-summary.md`, citing `legacy/mathlesson-v4.9.22/next-shit.txt:35-41`). The product goal is a better UX and visual design. The audit (L2, E5) found that the two cannot both be acceptance criteria: every screen would be built twice, and the main goal would only start after Phase 5.

## Decision

**Parity with v4.9.22 means behavioral parity, not visual parity.**

Behavioral parity covers:
- the same learner and author workflows can be completed
- the same lesson data is accepted and produced
- saved data and persistence stay compatible, through explicit migrations where keys or shapes change
- the same outputs: exports, print, and rendered math, diagrams, and plots
- the same keyboard and input capabilities (including the MathLive iPhone contract)
- accessibility at least as good as the baseline

Behavioral parity does **not** cover layout, colors, typography, spacing, component styling, animation feel, or pixel-level renderer output.

**Visual redesign is allowed and expected.** The design system (gate G5) is built now, and features are migrated directly into it. Screens are not rebuilt to match the legacy look first.

## Rules

1. A parity claim names the behavior and the test (automated or recorded manual check) that proves it. No test, no claim (audit E3).
2. Visual screenshot baselines (gate G4) are regression guards for the new design. They are not comparisons with v4.9.22.
3. The manual checklist `docs/testing/manual-checklists/mathlesson-v4.9.22-parity.md` stays the behavioral checklist. Visual items in it are informational only.
4. ADR-0004's evidence rules still apply in full. In particular, MathLive parity still requires real iPhone evidence.
5. Unsafe baseline behavior is not part of parity. ADR-0010 still governs: executable content is not re-introduced for parity.

## Consequences

- The UI direction in the Phase 0 summary is superseded. So are the phrases "no redesign beyond parity" (phased plan, Phase 4), "This is not a visual redesign" (component tree), and "no redesign during parity" (skills manifest). Each of those documents carries a note pointing here. Their original text is kept as history.
- Under ADR-0007, design skills may now inform implementation, not only review. They still must not change behavior covered by parity.
- Exact visual parity notes in the `docs/migration/phase-2-*` adapter docs become informational.
