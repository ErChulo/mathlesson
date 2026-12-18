# ADR-0041: Roofs And Precedence In Actuarial Answers

Status: Accepted

Date: 2026-12-18

Decided by: repository owner (asked for roofs and precedence on the answer keyboard).

Extends ADR-0040, whose "out of scope" listed roofs and precedence. Everything else there still holds.

## Decision

- A second keyboard tab, **Roof and precedence**, follows the Actuarial tab on a notation field. Its keys wrap the
  selection (`#@`), so a student types `xy` and then puts a roof over it: a roof (`\overgroup`), a bar (`\overline`),
  precedence 1 or 2 above or below (`\overset{1}`, `\underset{2}` and so on), any other number above or below, the angle,
  `x y z n : (12) t` and the digits. The overset/underset keys moved here from the Actuarial tab.
- The reader (`src/quiz/ian.ts`) writes each of these one way, inside a corner:
  - roof: `\overgroup`, `\widehat`, and the library's `\overanglebracket`, `\group`, `\roof` are all `\roof{…}`;
  - bar: `\overline{…}` (without `|`) and the library's `\joint{…}` are `\joint{…}`;
  - precedence: `\overset`, `\stackrel`, `\nthtop`, `\firsttop`… are `\top{n}{…}`, and the `under`/`bottom` forms
    `\bot{n}{…}`, as before.
  So a roof is not a bar, and neither is no mark. What is under the roof is compared in order and in full: `xy` is not
  `yx`, `x` followed by `y` is not `xy` under the roof. A roof or bar inside another roof, an empty one and an unclosed
  one are unreadable, hence wrong.
- Braces are matched, not guessed at, so a roof can hold a precedence mark.
- The author writes the status with the library's own words in the status field of the symbol, for example
  `<act-ax x="\overanglebracket{\firsttop{x}y}" n="n">`; the field's hint says so. The preview of the student's entry
  uses the same words, so what is drawn is what the library draws.
- Lesson prompt v1.12.

## Spike (Chromium, MathLive 0.111.4)

`\overgroup{xy}`, `\widehat{xy}`, `\overbrace{xy}`, `\wideparen{xy}`, `\overline{xy}` and nested `\overset`/`\underset`
all round-trip through `getValue('latex')` unchanged. `\overgroup` draws an arc with legs over the whole status, which
is the closest MathLive has to the library's "rule with splayed legs"; it was chosen for the key.
The library has no `\roof` macro (it is an error); `act-roof` is an element, not a macro, and a standalone `act-roof`
is not an answer, since a roof is part of a status.

## Out of scope

- A standalone `act-roof` or `act-preced` element as an answer; they are read only as part of a status.
- The other macros and other joint-life marks; structure-only equality (ADR-0040).
- Not tried on a real iPhone or in WebKit by hand (WebKit runs in CI); manual checklist ML-001..ML-009 is still open.
