# ADR-0037: Lesson JavaScript Runs In A Sandboxed Frame

Status: Superseded by ADR-0038

Date: 2026-12-16

Decided by: repository owner (every feature of v4.9.22 is to be migrated).

Replaces the "must not execute" rule of ADR-0010, and narrows ADR-0031 and ADR-0032 to "read first".

## Context

v4.9.22 lessons make tables, charts and boards with JavaScript of their own. The app read a subset of it
(ADR-0031, ADR-0032) and refused the rest. A trial showed that a sandboxed frame inside the offline
single file inherits the app's Content-Security-Policy, so it runs code only if that policy allows
`'unsafe-eval'`.

## Decision

- The app still reads a script itself first. Only what it cannot read goes to the sandbox.
- The sandbox is an `iframe` with `sandbox="allow-scripts"` and nothing else: an opaque origin, with no way
  to the app's page or storage. Its one script is `src/sandbox/boot.json`; the libraries and the job are
  sent to it as text.
- Both policies allow `'unsafe-eval'` and the hash of that one script, in `script-src` only. `connect-src`,
  `frame-src` and the rest are unchanged, so lesson code has no network.
- A board is shown in its frame. A table comes back as HTML and is sanitized like any lesson content. A chart
  comes back as data and is drawn by the app's own Plotly.
- The app's own source still may not call `eval` or `Function`; the safety guard allows them only in
  `src/sandbox/frameRuntime.js`.

## Consequences

- A file from someone else runs that person's code when shown, inside the sandbox. It cannot read lessons,
  notes or answers.
- The app lost a layer of defense: if a fault let lesson content reach code evaluation in the app itself,
  the policy would no longer stop it.
- The offline file is now 11,467 KiB, over the old limit of 10,483 KiB, mainly because Arquero and JSXGraph are packed a second time as text for the frame. The maintainer approved the higher size limits on 2026-12-16 (`perf-budget.json` log). The web build loads these files only when a lesson needs the frame.
- A script that never ends can freeze the page, as in v4.9.22. The 15 second limit cannot stop it where the
  browser gives the frame no process of its own.
- Arquero and a second copy of JSXGraph are in the build, as text.
- An exploration formula (`data-fn`) the app cannot read is computed in the same way, in a hidden frame that returns only numbers. The app draws them.
- A chart function that registers handlers (`el.on('plotly_click', …)`) keeps its frame while it is on screen. The app, which draws the chart, sends each event to it as plain values; the handlers change the chart or write beside it, and the app draws the result, cleaned like lesson content. No second copy of Plotly is needed. A handler cannot reach the lesson around the chart.
- Editor and author checks report syntax errors and faults they can see; they do not try sandbox scripts.
