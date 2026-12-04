# Open Dependency Advisories

As of 2026-12-04, after gate G1. Re-check with `npm audit`.

## Runtime (`npm audit --omit=dev`): 0 high, 0 critical

| Package | Severity | Why it is open |
| --- | --- | --- |
| `katex` 0.16.47 (also reported through `mermaid`) | low | The fix is in a newer 0.x line, which npm treats as breaking. The advisory needs an existing prototype pollution to bypass `trust`. Upgrade not attempted in G1. |

## Development only

`vitest` / `tinypool` (critical) and related moderate findings remain. Their fix needs a Vitest major upgrade (audit S4), which has not been approved. They run on developer machines and CI, and are not part of builds.
