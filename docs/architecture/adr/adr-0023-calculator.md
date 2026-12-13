# ADR-0023: The calculator uses Nerdamer, loaded on demand

Date: 2026-12-12. Status: accepted.

## Decision

Bundle `nerdamer` 2.1.0 (Apache-2.0), which v4.9.22 used for its symbolic operations, and load it when the calculator first runs. It parses input as math. Its one use of `new Function` (compiling an expression into a function) is not on any path the calculator calls, and the content security policy would block it.

v4.9.22 used math.js for "Evaluate numerically". Nerdamer evaluates too, so math.js is not added.

The budget grows: a new `nerdamer` lazy chunk (605 KB, 180 KB gzip), and the offline file by about the same.

## What differs from v4.9.22

- Numeric evaluation has no units or matrices.
- Inserting a result into a lesson waits for the editor's insert controls (gate M8b).
