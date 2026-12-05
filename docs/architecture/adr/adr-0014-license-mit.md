# ADR-0014: License — MIT

Status: Accepted. The third-party notices rule is enforced since gate G7b (2026-12-05).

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

- **Third-party notices in builds:** the bundled builds contain third-party code. Before the first release (gate G7), the build must ship the dependencies' license notices. For the offline single file (ADR-0012), that means embedding them or shipping them alongside. Until G7, no build is distributed as a release. **Done in gate G7b**; see below.
- **ADR-0003's license check gets a concrete rule:** a new runtime dependency must use a license compatible with MIT distribution (permissive, or weak copyleft such as MPL-2.0 used unmodified). Strong copyleft (GPL, AGPL) runtime dependencies need a new ADR.
- **`"private": true` stays in `package.json`.** It only prevents accidental npm publishing; it does not affect the license.

## Third-Party Notices (Gate G7b, 2026-12-05)

Both targets ship the full license texts: T1 as `dist/THIRD-PARTY-NOTICES.txt`, T2 as the same text in an inert `<template id="third-party-notices">` inside `dist-offline/index.html`. The T2 text is readable from `file://` through view source. It does not run, shows nothing and leaves the CSP and its script hashes unchanged.

`tools/build/notices.mjs` takes the package directories whose code or CSS is in the bundle (`chunk-map-plugin.mjs`), so each bundled version gets its own entry. The build fails when a package has no license file and no override for that exact version, when a license is not allowed, or when an override file no longer matches its recorded sha256. `npm run notices:check`, part of `npm run check`, verifies the built outputs.

**Allowlist:** MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, MPL-2.0, 0BSD, and OFL-1.1 for fonts only.

**Overrides** (`tools/build/license-overrides/`, copied by script, never typed):

- `fastdom@1.0.12`: no license file; the text is the License section of its README.
- `khroma@2.1.0`: no `license` field; recorded as MIT from its `license` file.
- KaTeX fonts: copyright records from the font files and the OFL 1.1 text from openfontlicense.org, which keeps its template header lines.

### Plotly's vendored code

The prebuilt `plotly.js-basic-dist-min` file contains other libraries that the chunk map cannot see. `plotly-vendored/` lists the direct dependencies that `npm view plotly.js@2.32.0 dependencies` reports, with texts, versions and sha256 in `manifest.json`. Where a range allows several versions, the highest one at the time the list was made (2026-12-05) is recorded; it may differ from the one Plotly built with. A different bundled Plotly version fails the build.

Texts that do not come from the package's tarball:

| Package | Source |
| --- | --- |
| `is-mobile@4.0.0` | License section of its README |
| `has-hover@1.0.1`, `color-alpha@1.0.4`, `color-rgba@2.1.1`, `svg-path-sdf@1.1.3` | License file committed to its repository **later** than the released version; years as written |
| `native-promise-only@0.8.1` | `https://getify.mit-license.org/`, the page its README links to, retrieved 2026-12-05. The page generates the year, and its email placeholder is kept |
| `color-normalize@1.5.0` | **Borrowed** from the `color-rgba` repository, with `color-normalize`'s own README line. Its author publishes no license file. The notice says so |

Two exceptions apply to the vendored list only, at these exact versions, never to packages in the chunk map: `gl-mat4@1.2.0` (Zlib) and `@plotly/mapbox-gl@1.13.4` (BSD-3-Clause; it declares "SEE LICENSE IN LICENSE.txt"). A new version of either fails the tests.

### Limits of the notices

- The Plotly list **can be larger** than what the basic bundle uses.
- It holds direct dependencies only, so it can also **miss** libraries that Plotly pulls in transitively.
- Code vendored inside other packages' dist files, and the small runtime helpers Vite adds, are not covered.
