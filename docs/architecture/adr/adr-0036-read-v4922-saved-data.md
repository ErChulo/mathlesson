# ADR-0036: Read What v4.9.22 Saved

Status: Accepted

Date: 2026-12-15

Decided by: repository owner ("all of the features on the original project being migrated").

## Context

Audit E1 kept the React app's storage (`mlr_*`) apart from the legacy keys (`ml_*`). So progress, notes, quiz answers and lessons saved in v4.9.22 did not appear.

## Decision

- On the first start, the app copies the legacy data into its own keys, then redraws once. A student copy does the same with the `ml_student_<title>_*` keys.
- The legacy keys are only read. They are never written or removed, so v4.9.22 keeps working.
- What the app already has wins; only what is missing is added.
- A marker records that the copy ran. It is outside the `mlr_` prefix, so "Clear saved data" does not bring the old data back.
- Imported lessons go through the same normalization as a file import, and are sanitized where shown.

## Consequences

- It works only where the browser shares storage between the two: for example the two files opened from the same computer in a browser that treats local files as one site. The web build cannot see data saved by a local file.
- Theme and layout preferences are not copied.
