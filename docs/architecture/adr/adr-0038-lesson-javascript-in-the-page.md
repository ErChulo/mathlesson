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

## Consequence, accepted by the owner

A lesson is a program. One imported from someone else can read, change or delete the progress, notes,
quiz answers and saved lessons in that browser. Import lessons only from people you trust.

The Content-Security-Policy still gives no network (`connect-src 'none'`, local images only). v4.9.22 had
no such limit; that difference is still open.
