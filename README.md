# mathlesson

Full framework for the creation of mathematical and applied-mathematical lessons on the web.

## Migration Audit

Phase 0 preserves the MathLesson v4.9.22 baseline and documents the React migration plan. Start with `docs/migration/phase-0-audit-summary.md`.

The preserved baseline is under `legacy/mathlesson-v4.9.22/`. Derived static analysis is under `analysis/` and must not be imported by future production code.

## The App

A React lesson player: the built-in lessons with math, diagrams, charts and geometry boards, a quiz with answer checking, a math keyboard, and lesson import and JSON export. It builds as a web app and as a single offline HTML file.

It is not at parity with v4.9.22. What is missing is listed in the [parity record](docs/testing/parity-results-v0.3.0-rc.1.md), with what was added since noted at its end. Authoring, print, and student and Reveal export are not migrated.

Run `npm run check` to typecheck, build, test and check the bundle budgets.

## Node And CI

Supported runtime: Node 22 or newer (`engines`: `>=22`); Node 22 is the reference version (`.nvmrc`). Use `nvm use` before installing.

CI (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`:

- `check (node 22)` and `check (node 26)`: `npm ci && npm run check` (typecheck, safety guard, tests with a coverage floor, build, bundle budgets). Node 26 keeps newer Node releases working.
- `audit (runtime deps)`: `npm audit --omit=dev --audit-level=high`.

See `docs/release/ci-and-branch-protection.md` for local reproduction and the branch protection settings for `main`.

## Releases

See [CHANGELOG.md](CHANGELOG.md) and [the release process](docs/release/release-process.md).

## License

MIT. See `LICENSE` and `docs/architecture/adr/adr-0014-license-mit.md`. `.agents/` contains third-party skills under their own licenses.
