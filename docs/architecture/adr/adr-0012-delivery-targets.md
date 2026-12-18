# ADR-0012: Delivery Targets — Offline Single File And Web

Status: Accepted

Date: 2026-12-04

Decided by: repository owner (gate G0, `docs/audit/2026-12-04-software-audit.md` finding L3).

## Context

No delivery target was recorded. The audit (L3) found that the Vite output is multi-chunk ES modules that do not run from `file://`, and that the legacy v4.9.22 file needs 26 CDN URLs. Neither runs in a locked-down classroom without network access. The usual way MathLesson is shipped is a single offline HTML file.

## Decision

Build **two targets from one source tree**.

### `build:offline` — primary invariant

- One self-contained HTML file. It opens from `file://` and makes **zero network requests**.
- All dynamic imports are inlined, and all assets (fonts, images) are embedded, using a single-file build plugin.
- The Content-Security-Policy is a `<meta http-equiv="Content-Security-Policy">` tag. `script-src` lists the sha256 hash of each inline script. It does not use `'unsafe-inline'` or `'unsafe-eval'`.

If the two targets ever conflict, the offline target wins.

### `build:web`

- Normal chunked Vite output, with lazy renderers, deployed to Vercel.
- The CSP and other security headers are set in `vercel.json` as HTTP headers, not in a meta tag.
- The repository owner connects the repository to Vercel. The repository only provides `vercel.json`.

### Rules

1. **Same app code for both targets.** Target differences live only in the build config and one small entry/bootstrap file. Components never branch on the target (no `if (target === ...)` in components).
2. **No feature may need the network at runtime.** The offline target must stay fully functional.
3. **CI builds both targets on every PR.**
4. **The e2e tests (gate G4) run against both targets:** the offline file through `file://`, and the web build through `vite preview`.
5. **Separate size budgets (gate G6).** Offline: total file size. Web: initial-load gzip plus per-chunk limits. (Implemented in `perf-budget.json`; see `docs/testing/perf-budget.md`.)

## Consequences

- **CSP finding S5 is split by target.** (Implemented in gate GB; see [ADR-0015](adr-0015-content-security-policy.md). Measurement showed `'unsafe-inline'` in `style-src` is required, by Mermaid.) The audit's `script-src 'self'` applies to the web target only; the offline target needs hashes. `style-src` may need `'unsafe-inline'` for Mermaid's SVG `<style>` output and KaTeX style attributes. If it does, the gate that implements the CSP records that here rather than hiding it.
- **The bundle budgets in ADR-0011 apply to the web target only.** Gate G6 adds the offline total-size budget (in `perf-budget.json`, not a new ADR). Lazy loading does not reduce what the offline file transfers, only how much it parses up front. Partial bundles (such as Plotly) are therefore the main size lever for offline.
- **Storage collisions get more likely (audit E1).** Chrome gives every `file://` page one shared storage origin, so legacy and React files opened from disk can read each other's `localStorage` keys. Namespacing React storage keys (gate G2) is therefore required, not optional.
- **The offline file will be large** (several MB) until the partial bundles of gate G6 land. *Gate G6:* the partial Plotly bundle ([ADR-0017](adr-0017-plotly-partial-bundle.md)) cut it from 8,897,927 to 6,201,655 bytes. `offline.totalBytes` in `perf-budget.json` now limits it ([perf-budget.md](../../testing/perf-budget.md)). A separate ADR was not needed: the budget file holds the T2 limit beside the web limits.
- **Future dependencies must be bundleable.** Any new runtime dependency has to be bundleable with no network fetch at runtime (no CDN loaders, no remote fonts, no runtime `fetch` of assets).

## Implementation

Gate GB (`gate/gb-build-targets`): `build:web`, `build:offline`, the CSP policy module, `vercel.json`, the offline verifier, and both builds in `npm run check`. Gate G4 adds the runtime proof (opens from `file://` with zero network requests, no CSP violations).

Gate GB added `build:web`, `build:offline`, the CSP policy module and its build-time verifier (ADR-0015), and `vercel.json`, and put both builds in `npm run check`. The offline CSP sets `connect-src 'none'` and `default-src 'none'`, so the browser blocks remote loads. Gate G4 adds the runtime test (`e2e/smoke.e2e.ts`, CI job `e2e`). In Chromium and WebKit, desktop and mobile, `dist-offline/index.html` opens from `file://`, runs the smoke flow including KaTeX, Mermaid and Plotly, and makes 0 requests outside `file:`, `data:`, `blob:` and `about:`, with 0 CSP violations. A positive control (`e2e/csp-negative.e2e.ts`) shows that a `fetch` from the file is blocked by `connect-src` and that the listeners report it. The same specs run against `dist/` under `vite preview` with the `vercel.json` headers. See `docs/testing/e2e.md`.

**Update 2026-12-18 (ADR-0038):** a lesson may now load pictures, data and pages from the web, so "zero network requests" holds for the app itself, not for what a lesson asks for.

**Update 2026-12-18 (ADR-0042):** code is never loaded from the web either: no remote script, style or font on either target.
