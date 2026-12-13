# Remaining features

Confirmed by the user on 2026-12-12: migrate everything. One gate is one branch and one pull request. A gate is done when its behavior has tests and CI is green on main.

| Gate | Content | Legacy items | Status |
| --- | --- | --- | --- |
| L4 | Quiz review buttons, video blocks, clear saved data | QUIZ-004, RND-007, PER-002 | Done |
| L5 | Calculator panel | | Done; inserting results comes with M8b |
| L6 | Statistics panel and statistics blocks | RND-008 | Done; inserting results comes with M8b |
| M8a | Lesson editor: create, edit, save, delete, preview, sections and quiz questions | AUTH-001, AUTH-002 | Done |
| M8b | Insert toolbar and block editing (workspace and structured workbench) | AUTH-007, AUTH-008 | |
| M8c | Authoring guide, prompt library, lesson planner and diagnostics | AUTH-009 | |
| M9 | Print and print/PDF planner | EXP-006 | |
| M10 | Student standalone export | EXP-003, EXP-004 | |
| M11 | Reveal export and planner | EXP-005 | |

## Decided not to carry over

| Legacy feature | Why |
| --- | --- |
| Rotate-your-phone hint (MOB-004) | The user asked for it only if the math keyboard could not work upright. It can. |
| Stress Test Runner, development assets | Tools for developing the old file; automated tests replace them. |
| Running lesson JavaScript | ADR-0010. |

Lesson export is JSON (AUTH-003 to AUTH-006, EXP-001, EXP-002: done).

## Needs a person

A real iPhone, and a side-by-side session with the legacy file. Until then parity is not claimed.
