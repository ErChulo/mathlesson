# ADR-0038: Lesson JavaScript Runs In The Page

Status: Accepted

Date: 2026-12-17

Decided by: repository owner (identical in functionality to v4.9.22).

Replaces ADR-0010's "must not execute" rule, ADR-0031, ADR-0032 and ADR-0037.

## Decision

- Table, chart, board and exploration code runs in the app's page with `Function`, with the full Plotly,
  Arquero and JSXGraph as globals, as v4.9.22 ran it. The script reader and the sandboxed frame are removed.
- What a table script returns is inserted as written.
- Only the modules named in the safety guard may evaluate text.

- Lesson section HTML is shown as written: styles, ids, controls, canvases and inline handlers. The
  lesson HTML sanitizer is removed, and the policy gains `script-src-attr 'unsafe-inline'`. A
  `<script>` tag in the HTML does not run, as it did not with v4.9.22's `innerHTML`. The SVG and
  Mermaid sanitizers stay (S1).

## Consequence, accepted by the owner

A lesson is a program. One imported from someone else can read, change or delete the progress, notes,
quiz answers and saved lessons in that browser. Import lessons only from people you trust.

The Content-Security-Policy blocks `fetch` (`connect-src 'none'`), remote images and frames. v4.9.22 had
no such limit; that difference is still open. It is not a barrier against a hostile lesson: a script
can still send data away by loading sound or video from a remote address (ADR-0035) or by
navigating the page.
