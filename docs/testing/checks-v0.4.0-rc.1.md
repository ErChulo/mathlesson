# Not run on real hardware (first written for v0.4.0-rc.1, updated 2026-12-18)

No real iPhone, projector or school computer was used for this project. Everything was run in Chromium on a computer,
and in the Safari engine (WebKit) in emulation in the online checks. Emulation is not hardware.

What was run instead, and where the result is written:

| Not run on hardware | What stands in for it |
| --- | --- |
| Charts, diagrams and boards on a phone, with touch (ML-001 to ML-009) | iPhone-sized Chromium and WebKit runs; boards drag in the end-to-end tests |
| The math keyboard on a phone | Tap on a math answer opens it, in both v4.9.22 and the new app ([keys-and-phone](parity/keys-and-phone.md)) |
| Quiz and score on a phone (MOB-001 to MOB-003) | Quiz runs in both apps ([quiz-and-exercises](parity/quiz-and-exercises.md)) |
| Student copy and slide deck opened from a phone's Files app (EXP-004) | Both exports of every lesson opened from disk and paged through ([exports](parity/exports.md)) |
| Print to PDF from Safari (EXP-006) | Print to PDF from Chromium, both apps ([print](parity/print.md)) |
| A slide deck on a projector | Contrast checked automatically in `e2e/deck.e2e.ts` |
| `dist-offline/index.html` on a school computer, and how long the first screen takes | The file makes no network request (`e2e` N6); size budgets in `perf-budget.json` |

The comparison with the old file is in [parity-record.md](parity-record.md).
