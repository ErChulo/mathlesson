# CI And Branch Protection

Gate G3 from `docs/audit/2026-12-04-software-audit.md`. Pass condition: a red PR cannot merge into `main`.

## What CI Runs

Workflow: `.github/workflows/ci.yml`. Triggers: every `pull_request`, and `push` to `main`. Token permissions: `contents: read`. Actions are pinned to full commit SHAs.

| Check name (used by branch protection) | Node | Commands |
| --- | --- | --- |
| `check (node 22)` | 22 (supported runtime) | `npm ci`, `npm run check` |
| `check (node 26)` | 26 (forward-compatibility canary) | `npm ci`, `npm run check` |
| `audit (runtime deps)` | from `.nvmrc` | `npm audit --omit=dev --audit-level=high` |
| `e2e` | the Node in the Playwright image | `npm ci`, `npm run build`, `npm run test:e2e` in `mcr.microsoft.com/playwright:v1.65.2-noble` (pinned by digest). Gate G4; see [e2e.md](../testing/e2e.md). |

`npm run check` = typecheck → safety guard → build → notices check → `vitest run --coverage` (fails below the floor) → bundle budget report. The build runs before the tests because the CSP tests inspect `dist` and `dist-offline`.

Notes:

- `engines` declares `>=22`. Node 22 (`.nvmrc`) is the reference runtime; the Node 26 job keeps newer Node releases working.
- The audit job can turn red when a new advisory is published, even with no code change. That is intended: fix the dependency, do not lower the level.
- `moderate` and `low` runtime advisories (currently mermaid via katex, and katex) do not fail the gate. They are tracked by gate G1.

## Coverage Floor

Provider: `@vitest/coverage-v8`. Configured in `vite.config.ts` (`test.coverage.thresholds`).

Measured 2026-12-04 (gate G4), identical on Node 22.23.5 and Node 26.13.0:

| Metric | Measured | Floor |
| --- | ---: | ---: |
| Statements | 90.61% | 90 |
| Branches | 73.40% | 73 |
| Functions | 88.05% | 88 |
| Lines | 90.61% | 90 |

Rule: floors are `Math.floor` of a measured value. Raise them when coverage rises. Never lower them to make a check pass.

## Reproduce CI Locally

```bash
nvm install 22 && nvm install 26
nvm exec 22 npm ci && nvm exec 22 npm run check
nvm exec 26 npm run check
npm audit --omit=dev --audit-level=high
```

### Why Node >= 25 needed a test-setup fix

Node 25+ defines its own `localStorage` / `sessionStorage` globals. Without `--localstorage-file` they are `undefined`, and they shadow jsdom's storage under Vitest, so `window.localStorage` was undefined in tests (5 App tests failed on Node 26.13.0). `src/test/setup.ts` calls `ensureWebStorage` (`src/test/storage.ts`), which installs jsdom's own Storage, or an in-memory Storage, when the global is missing or broken. `src/test/storage.test.ts` proves it on every CI Node version.

## Branch Protection For `main` (repository owner does this once)

Do this after the G3 PR has run CI at least once: GitHub only offers check names it has already seen.

1. **Settings → General → Pull Requests**: enable **Automatically delete head branches**.
2. **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
   - Ruleset name: `main`
   - Enforcement status: **Active**
   - Target branches: **Add target → Include default branch**
3. Enable these rules:
   - **Restrict deletions**
   - **Block force pushes**
   - **Require a pull request before merging**. Required approvals: **0** (a solo owner cannot approve their own PR; 1 would block every merge).
   - **Require status checks to pass**, with **Require branches to be up to date before merging** ticked. Add these checks (source: GitHub Actions):
     - `check (node 22)`
     - `check (node 26)`
     - `audit (runtime deps)`
     - `e2e` (gate G4; add it once it has run green on a PR)
4. **Bypass list: leave empty.** The owner is a repository admin; any bypass entry lets a red PR merge and breaks the gate.
5. Save.

### Verify

```bash
gh api repos/ErChulo/mathlesson/rules/branches/main \
  --jq '[.[] | {type, checks: (.parameters.required_status_checks // [] | map(.context))}]'
gh api repos/ErChulo/mathlesson/rulesets --jq '.[] | {name, enforcement, bypass: .bypass_actors}'
```

Expected: rules `deletion`, `non_fast_forward`, `pull_request`, `required_status_checks` with the 4 contexts; enforcement `active`; empty bypass list.

Verified 2026-12-11 with the commands above: the four rules, the 4 contexts (`check (node 22)`, `check (node 26)`, `audit (runtime deps)`, `e2e`), enforcement `active`, no bypass actors. The red-PR refusal itself has not been exercised.

Proof that a red PR cannot merge: open a draft PR with one failing assertion, wait for `check (node 22)` to fail, then `gh pr merge <n> --merge` must be refused. Close the PR and delete its branch.
