# ADR-0014: License — MIT

Status: Accepted

Date: 2026-12-04

Decided by: repository owner (gate G0, audit finding R4).

## Context

The repository had no LICENSE (audit R4), so by default all rights were reserved. The repository is public.

The runtime dependencies are permissively licensed. React, KaTeX, Mermaid and plotly.js are MIT. DOMPurify (a transitive dependency through Mermaid, and planned as a direct dependency in gate G1) is dual-licensed MPL-2.0 OR Apache-2.0.

## Decision

The repository is licensed under the **MIT License**. The license text is in `LICENSE`, and `package.json` declares `"license": "MIT"`.

### Scope

MIT covers the code and documentation authored for this repository. That includes `src/`, `tools/`, `docs/`, the configuration files, and the preserved v4.9.22 baseline under `legacy/` and its derived analysis under `analysis/`.

Excluded, because they keep their own licenses:

- **`.agents/`:** vendored third-party agent skills, recorded in `skills-lock.json` and `docs/tooling/skills-manifest.md`. Each skill is under its upstream license (for example, `.agents/skills/frontend-design/LICENSE.txt`).
- **npm dependencies** (`node_modules/`, not committed), including the code that the production builds bundle.
- **Libraries the legacy v4.9.22 file loads at runtime from CDNs.** They are not stored in this repository.

## Consequences

- **Third-party notices in builds:** the bundled builds contain third-party code. Before the first release (gate G7), the build must ship the dependencies' license notices. For the offline single file (ADR-0012), that means embedding them or shipping them alongside. Until G7, no build is distributed as a release.
- **ADR-0003's license check gets a concrete rule:** a new runtime dependency must use a license compatible with MIT distribution (permissive, or weak copyleft such as MPL-2.0 used unmodified). Strong copyleft (GPL, AGPL) runtime dependencies need a new ADR.
- **`"private": true` stays in `package.json`.** It only prevents accidental npm publishing; it does not affect the license.
