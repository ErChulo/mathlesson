# ADR-0031: Arquero table scripts are read and computed, never run

Date: 2026-12-13. Status: accepted.

## Context

v4.9.22 makes tables two ways: a `<script type="text/arquero">` block, and a lesson's `tables` functions. Both are JavaScript from the lesson file, which this app does not run (ADR-0010). Table generation is a requirement. The Arquero library cannot be used as it is: it builds code with `Function`, which the Content Security Policy would have to allow for the whole app (`unsafe-eval`).

## Decision

The app parses a table script with acorn 8.19.2 and computes its result with its own interpreter (`src/arquero/`). Nothing from the script is handed to the browser as code.

- Only listed names exist: `aq`, `renderAqTable`, `Math`, `Number`, `String`, `Array`, `Object` helpers and the list, text and table methods in `src/arquero/members.ts`. `window`, `document`, `fetch`, `this`, `new`, `constructor` and `__proto__` are refused.
- Table verbs: `from`, `table`, `filter`, `derive`, `select`, `rename`, `groupby`, `ungroup`, `rollup`, `count`, `orderby`, `desc`, `slice`, `dedupe`, `join`, `join_left`, and `aq.op` aggregates.
- A script has limits on length, steps, rows, text and depth, so it cannot hang the page.
- The HTML it returns goes through the lesson sanitizer.
- Anything outside this list shows a message that names it, and the editor reports it.

The code is loaded only when a lesson has a table.

## Consequences

- A script that uses another part of JavaScript or Arquero shows the message instead of a table. The list can be extended.
- It is our implementation of the verbs, not Arquero. Tables from ten scripts were compared with the v4.9.22 file running Arquero 8.0.3 on 2026-12-13 and were the same; `src/arquero/run.test.ts` keeps those rules.
- `offline.totalBytes` was raised for acorn and the interpreter (`perf-budget.json`).
- Other lesson JavaScript (`plots`, event handlers, scripts) still does not run.
