# Remaining features

Confirmed by the user on 2026-12-12: migrate everything. One gate is one branch and one pull request. A gate is done when its behavior has tests and CI is green on main.

| Gate | Content | Legacy items | Status |
| --- | --- | --- | --- |
| L4 | Quiz review buttons, video blocks, clear saved data | QUIZ-004, RND-007, PER-002 | Done |
| L5 | Calculator panel | | Done |
| L6 | Statistics panel and statistics blocks | RND-008 | Done |
| M8a | Lesson editor: create, edit, save, delete, preview, sections and quiz questions | AUTH-001, AUTH-002 | Done |
| M8b | Insert toolbar and block editing (workspace and structured workbench) | AUTH-007, AUTH-008 | Done |
| M8c | Authoring guide, prompt library, lesson planner and diagnostics | AUTH-009 | Done |
| M9 | Print and print/PDF planner | EXP-006 | Done |
| M10 | Student standalone export | EXP-003, EXP-004 | Done |
| M11 | Reveal export and planner | EXP-005 | Done |
| A1 | Actuarial notation components render in lessons (new feature, ADR-0039) | | Done |
| A2 | Editor picker for actuarial symbols: Insert bar, inline insert at the cursor, Code Blocks, guide and prompt v1.10 (new feature) | | Done |
| A3 | Students answer in actuarial notation: Actuarial keyboard tab, live preview, symbol-wise grading, authoring toggle, prompt v1.11 (new feature, ADR-0040) | | Done |
| A4 | Roofs, joint bars and precedence numbers in actuarial answers: Roof and precedence keyboard tab, prompt v1.12 (new feature, ADR-0041) | | Done |

## Decided not to carry over

| Legacy feature | Why |
| --- | --- |
| Rotate-your-phone hint (MOB-004) | The user asked for it only if the math keyboard could not work upright. It can. |
| Running lesson JavaScript | ADR-0010. Arquero tables, chart functions and board code work without it (ADR-0031, ADR-0032). Superseded by ADR-0038: it runs in the page. |
| Libraries loaded from a CDN | ADR-0042. Every library is bundled; the owner chose offline-capable over loading code from the web. |

The Stress Test Runner and development assets were first left out, then added on 2026-12-13 at the user's request.

Lesson export is JSON (AUTH-003 to AUTH-006, EXP-001, EXP-002: done).

## Limits

The side-by-side comparison with the legacy file is done (see `docs/testing/parity-record.md`). No real iPhone was used.
