# Learner-mode parity record, v0.3.0-rc.1

Checklist: [mathlesson-v4.9.22-parity.md](manual-checklists/mathlesson-v4.9.22-parity.md). Date: 2026-12-12.

**Parity with v4.9.22 is not claimed.** Nobody has run the manual checklist: no side-by-side session with the legacy file, and nothing on a real iPhone. This record says what automated tests cover and what is known to be missing. A row marked "Test" means the named behavior has a test, not that the checklist item passed.

The browser tests run on Chromium and WebKit, including an emulated iPhone, in CI.

## Known gaps (learner mode)

| Missing | Where v4.9.22 had it |
| --- | --- |
| Interactive explorations (sine wave, 3D surface) | Demo, Overview. The page says they are not available. The 3D one also needs a Plotly bundle with 3D traces (ADR-0017). |
| Canvas animation | Demo, Audio & Video. The page says it is not available. |
| Audio player, and playback of a lesson's narration (`audio.src`) | Demo, Audio & Video; imported lessons |
| Rotate-your-phone hint in math fields (MOB-004) | Phones |
| "Review Answers" and "Back to score" scroll buttons | Quiz results |
| Calculator and statistics panels | Sidebar |
| Inline code in imported lessons (boards, plots, tables) | Never run, by decision (ADR-0010, ADR-0021) |

## Deliberate differences

- Saved state uses `mlr_` keys. Progress, answers and imported lessons from v4.9.22 are not carried over (ADR-0018); export lessons there and import the files here.
- Up and down arrows scroll the page; only left and right change section.
- Math quiz answers survive a reload (v4.9.22 lost them).
- The answer checker fixes two legacy grading bugs (ADR-0019).

## By checklist item

| Items | Status | Evidence |
| --- | --- | --- |
| SET-001 | Checked | `sha256sum -c legacy/mathlesson-v4.9.22/SHA256SUMS`: all files OK |
| SET-002 to SET-004 | Not run | Baseline setup for a manual session |
| NAV-001, NAV-002 | Test | `player.test.tsx`; e2e "section switch and lesson switch", "every built-in section renders" |
| NAV-003 | Test | `player.test.tsx` "arrow keys" (left and right only) |
| NAV-004 | Test | `correctness.test.tsx`; `player.test.tsx` "B1" |
| NAV-005, NAV-006 | Test | `App.test.tsx`, `shell.test.tsx`; e2e "theme toggle switches and persists" |
| MOB-001 to MOB-003 | Partly | Drawer: `shell.test.tsx`, e2e U4 and U5. No test rotates a phone with the drawer or a math field open |
| MOB-004 | Missing | |
| ML-001 to ML-006 | Partly | `mathliveAdapter.test.ts` (with a stand-in field); e2e "inline exercise" (desktop and emulated phone). Not tried on a real iPhone |
| ML-007 to ML-009 | Partly | Unmount closes the keyboard (`mathliveAdapter.test.ts`). Landscape and safe areas not tested |
| QUIZ-001 to QUIZ-003 | Test | `quiz.test.tsx`, `gradeQuiz.test.ts`; e2e "quiz". Storage keys differ, and feedback styling was not compared with v4.9.22 |
| QUIZ-004 | Partly | Reset tested; no review buttons |
| EX-001 to EX-003 | Test | `ExerciseBlock.test.tsx`, `grade.test.ts`. Accepted answers were not compared side by side |
| RND-001, RND-003 | Test | `player.test.tsx`; e2e U2 and "every built-in section renders" |
| RND-002 | Partly | Plots render (e2e U3). Explore widgets are missing |
| RND-004, RND-005 | Partly | e2e "geometry boards draw, follow a narrow window and move a point". Not tried on a real iPhone |
| RND-006 | Test | `player.test.tsx` "shows the built-in table"; `scrollFocus.test.ts` |
| RND-007 | Partly | SVG: e2e N1 to N3. No audio or video playback |
| RND-008 | Missing | Statistics blocks |
| PER-001 | Test | `player.test.tsx`, `quiz.test.tsx`, `shell.test.tsx` |
| PER-002 | Partly | Quiz reset and lesson removal tested. There is no clear-everything control |
| PER-003 | Test | `persistence.test.ts` |
| PER-004 | Differs | Legacy `ml_*` keys are not read (ADR-0018) |
| AUTH-003 to AUTH-006 | Test | `importExport.test.ts`, `src/app/importExport.test.tsx`; e2e "import and export" |
| AUTH-001, AUTH-002, AUTH-007 to AUTH-009 | Not migrated | Authoring (M8+) |
| EXP-001, EXP-002, EXP-007 | Test | `src/lessons/importExport.test.ts`. JSON only; the file format is not identical to v4.9.22's |
| EXP-003 to EXP-006 | Not migrated | Student, Reveal and print export (M8+) |

## Needs a person before a parity claim

1. ML-001 to ML-009 and MOB-001 to MOB-003 on a real iPhone, portrait and landscape.
2. A side-by-side session with the legacy file for quiz feedback, accepted answers and board behavior.
3. Open `dist-offline/index.html` from a phone or a school computer and time the first screen.

## Added in v0.3.0-rc.2

The tables above describe v0.3.0-rc.1 as tagged. v0.3.0-rc.2 adds:

| Feature | Test | Still not there |
| --- | --- | --- |
| Demo tone player and lesson narration | `DemoAudio.test.tsx`, `Narration.test.tsx` | Narration from another site is not loaded |
| Demo canvas animation | `DemoCanvas.test.tsx` | |
| Interactive explorations (2D curve, 3D surface) | `exploration.test.ts`, `Exploration.test.tsx`, `smoke.e2e.ts` | Surface zoom, hover values, contours and numbered axes; lesson formulas using other JavaScript (ADR-0022) |

No video playback, and nothing here was checked on a real phone.

## Added after v0.3.0-rc.2

| Feature | Legacy items | Test | Record |
| --- | --- | --- | --- |
| Clear saved data, video blocks, quiz review | PER-002, RND-007, QUIZ-004 | unit and e2e | CHANGELOG |
| Calculator, statistics | RND-008 | unit and e2e | ADR-0023, ADR-0024 |
| Lesson editor, block editing, authoring guide and planner | AUTH-001, AUTH-002, AUTH-007 to AUTH-009 | unit, `editor.e2e.ts` | ADR-0025 to ADR-0027 |
| Printing | EXP-006 | unit, `print.e2e.ts` | ADR-0028 |
| Student copy | EXP-003, EXP-004 | unit, `student.e2e.ts` (Chromium phone emulation, no real iPhone) | ADR-0029 |
| Slide deck | EXP-005 | unit, `deck.e2e.ts` | ADR-0030 |

## Added after v0.4.0-rc.2: answer checking side by side

`tools/parity/compare-grading.mjs` ran the v4.9.22 checker and the current one on 126 answers (2026-12-13). What still differs is listed in ADR-0019. It covers typed text, not the math keyboard on a device, and not feedback styling.
