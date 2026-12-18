# Architecture Decision Records

These ADRs capture proposed Phase 0 decisions for the MathLesson React migration. They are not implementation work.

## Status Values

| Status | Meaning |
| --- | --- |
| Proposed | Written for review; not yet accepted as a hard constraint |
| Accepted | Approved for implementation planning |
| Superseded | Replaced by a later ADR |

## Index

| ADR | Status | Decision |
| --- | --- | --- |
| [ADR-0001](adr-0001-repository-and-baseline-layout.md) | Proposed | Repository, baseline, analysis, and future source layout |
| [ADR-0002](adr-0002-codegraph-policy.md) | Proposed | CodeGraph usage and index policy |
| [ADR-0003](adr-0003-package-manager-and-dependency-pinning.md) | Proposed | npm, lockfiles, and exact dependency versions |
| [ADR-0004](adr-0004-baseline-parity-and-evidence-gates.md) | Proposed | What counts as baseline evidence and parity |
| [ADR-0005](adr-0005-react-module-and-renderer-boundaries.md) | Proposed | React component, service, and renderer adapter boundaries |
| [ADR-0006](adr-0006-documentation-site-and-api-docs.md) | Proposed | VitePress and TypeDoc documentation policy |
| [ADR-0007](adr-0007-local-agent-skills-and-tool-provenance.md) | Proposed | Project-local skills, lockfile, and security notes |
| [ADR-0008](adr-0008-mathweaver-provenance-boundary.md) | Proposed | Defer MathWeaver inspection until after parity |
| [ADR-0009](adr-0009-renderer-adapter-contract.md) | Proposed | Renderer adapter contract, lifecycle, fixtures, and test gates |
| [ADR-0010](adr-0010-canonical-source-and-executable-content-policy.md) | Accepted; partly replaced by ADR-0037 | Canonical source ownership, DOM non-canonical enforcement, and executable content policy |
| [ADR-0011](adr-0011-renderer-bundle-budget-policy.md) | Accepted (budgets replaced by G6) | Renderer dynamic-import budget policy and bundle reporting; limits now in `perf-budget.json` |
| [ADR-0012](adr-0012-delivery-targets.md) | Accepted | Two delivery targets from one tree: offline single HTML file (primary invariant) and web build for Vercel |
| [ADR-0013](adr-0013-behavioral-parity.md) | Accepted | Parity with v4.9.22 means behavioral parity; visual redesign is allowed |
| [ADR-0014](adr-0014-license-mit.md) | Accepted | MIT license; `.agents/` and dependencies keep their own licenses |
| [ADR-0015](adr-0015-content-security-policy.md) | Accepted | Content-Security-Policy per delivery target: HTTP header for web, hashed `<meta>` for offline; `style-src 'unsafe-inline'` justified by Mermaid |
| [ADR-0016](adr-0016-design-tokens.md) | Accepted | Design tokens: CSS custom properties in one file, plain-hex colors that renderers read at runtime, theme from `prefers-color-scheme` |
| [ADR-0017](adr-0017-plotly-partial-bundle.md) | Accepted | Ship `plotly.js-basic-dist-min` (scatter, bar, pie); lessons may use only what it draws; 3D needs a new ADR |
| [ADR-0018](adr-0018-legacy-storage-not-imported.md) | Accepted | The React app does not import v4.9.22 `ml_*` storage |
| [ADR-0019](adr-0019-answer-checker.md) | Accepted | A small answer checker instead of a computer algebra system; no complex numbers, matrices or sets |
| [ADR-0020](adr-0020-mathlive.md) | Accepted | Bundle MathLive, load it on demand with KaTeX's fonts; offline file grows by about 0.8 MiB |
| [ADR-0021](adr-0021-jsxgraph.md) | Accepted | Bundle JSXGraph, load it on demand, draw named boards only; offline file grows by about 1.5 MiB |
| [ADR-0022](adr-0022-explorations.md) | Accepted | Explorations parse their formula and never run it; the 3D surface is SVG, with no new dependency |
| [ADR-0023](adr-0023-calculator.md) | Accepted | The calculator uses Nerdamer 2.1.0, loaded on demand; no math.js |
| [ADR-0024](adr-0024-statistics.md) | Accepted | Statistics on jStat 1.9.6, loaded on demand; histograms drawn as bars |
| [ADR-0025](adr-0025-lesson-editor.md) | Accepted | The lesson editor saves through the import path; plain text area, stored draft |
| [ADR-0026](adr-0026-block-editing.md) | Accepted | Block editing works on lossless slices of the source; insert menu; calculator and statistics inserts |
| [ADR-0027](adr-0027-authoring-help.md) | Accepted | Authoring guide written anew; lesson prompt v1.6; planner with diagnostics |
| [ADR-0028](adr-0028-printing.md) | Accepted | Printing through a prepared print view of every section; print classes honored |
| [ADR-0029](adr-0029-student-copy.md) | Accepted | Student copy: the self-contained app with one lesson as inert data |
| [ADR-0030](adr-0030-slide-deck.md) | Accepted | Slide deck export with bundled reveal.js; one set of slide-break rules |
| [ADR-0031](adr-0031-table-scripts.md) | Accepted | Arquero table scripts are read and computed by the app, never run |
| [ADR-0032](adr-0032-chart-and-board-code.md) | Accepted | Lesson chart functions and board code are read and drawn, never run |
| [ADR-0033](adr-0033-impeccable-for-claude-code.md) | Accepted | The Impeccable skill for Claude Code leads the visual redesign |
| [ADR-0034](adr-0034-open-notebook.md) | Accepted | The interface is an open notebook with a sliding notes page |
| [ADR-0035](adr-0035-narration-from-other-sites.md) | Accepted | Narration may come from another website over https, contacted only on Play |
| [ADR-0036](adr-0036-read-v4922-saved-data.md) | Accepted | What v4.9.22 saved is copied once and never changed |
| [ADR-0037](adr-0037-sandboxed-lesson-javascript.md) | Superseded | Lesson JavaScript the app cannot read runs in a sandboxed frame; the policy allows `'unsafe-eval'` |
| [ADR-0038](adr-0038-lesson-javascript-in-the-page.md) | Accepted | Lesson JavaScript runs in the app's page, as in v4.9.22 |
| [ADR-0039](adr-0039-actuarial-notation-components.md) | Accepted | Lessons may use the owner's IAN web components (`actuarial-symbols` 1.2.0), loaded lazily |
| [ADR-0040](adr-0040-actuarial-notation-answers.md) | Accepted | Students answer in IAN: an Actuarial keyboard tab, a live preview, and symbol-wise grading |
| [ADR-0041](adr-0041-actuarial-roof-precedence-answers.md) | Accepted | Roofs, joint bars and precedence numbers can be answered, on a second keyboard tab |
| [ADR-0042](adr-0042-no-web-loaded-code.md) | Accepted | Scripts, styles and fonts are never loaded from the web; the app stays bundled |
