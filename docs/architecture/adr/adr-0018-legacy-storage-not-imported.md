# ADR-0018: Legacy `ml_*` storage is not imported

Date: 2026-12-12. Status: accepted.

## Decision

The React app reads and writes only its own `mlr_*` keys. It does not read, convert or delete the `ml_*` keys of v4.9.22 (visited and done sections, notes, quiz answers, saved lessons).

## Reason

The two apps store different shapes, and a shared origin is not guaranteed (ADR-0012: an offline file has its own storage). A converter would be code that runs once on untrusted stored data.

## Consequence

A learner moving from v4.9.22 starts with no progress or notes. The old data stays readable by the old file. Lessons saved by authors can be brought over as JSON files once import exists (gate M7).

Test: `src/app/storageKeys.test.tsx`.
