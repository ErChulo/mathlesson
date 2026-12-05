# MathLesson — Software Audit (2026-12-04)

Repository: `ErChulo/mathlesson` @ `ebe725b` (main, 34 commits, last commit 2026-07-25).
Scope: React migration app (`src/`), tooling, docs, legacy baseline v4.9.22.
Method: static read, `npm run check`, `npm audit`, headless Chrome (desktop 1440×900, mobile 390×844), axe-core, adversarial probes.

## 1. Verdict

The engineering method is strong. The product is not near RC.

- Documentation and governance: high quality (11 ADRs, risk register, adapter contract).
- Feature parity with v4.9.22: low. No learner workflow runs in React yet.
- Security: 1 confirmed critical defect (SVG sanitizer bypass).
- Release engineering: absent (no CI, no tags, no license).

"Above RC" applies to a feature-complete product. The React app has 5 of about 20 subsystems as adapters and 0 learner workflows. Thus RC is a property you can give to the **platform** (gates, tests, security, design system) now. You cannot give it to the **product** before the migration is done.

## 2. Logic problems in the request

| # | Problem | Consequence | Fix |
|---|---|---|---|
| L1 | "Before migration" — but the migration already started. Phases 0–1 are done; Phase 2 is partial. | Hardening the legacy file to RC+ means editing the immutable baseline (ADR-0001) and then rewriting it. Double work. | Freeze legacy. Harden the React platform instead. |
| L2 | Main goal = UX/aesthetics. Current plan = "A: preserve UI exactly, redesign after parity" (`next-shit.txt`, Phase 0 summary). | The main goal starts after Phase 5. Every migrated screen is built twice. | Change parity definition: behavioral parity, not visual parity. Build the design system now; migrate features directly into it. |
| L3 | No delivery target is stated. Your usual target is a single offline HTML file. | Vite output is multi-chunk ES modules. It does not run from `file://`. Legacy needs 26 CDN URLs. Neither runs in a locked-down environment. | Decide: static host vs single-file offline build. Record as ADR-0012. |

## 3. Maturity scorecard (0–5)

| Dimension | Score | Evidence |
|---|---|---|
| Architecture and docs | 4 | 11 ADRs, renderer contract, risk register R-001…R-024 |
| Correctness and tests | 3 | typecheck pass; 69/69 unit tests pass; 1 confirmed state bug; 0 e2e; no coverage |
| Security | 1 | SVG sanitizer bypass ×4; Mermaid `securityLevel: 'loose'`; DOMPurify high advisory in runtime tree |
| Dependencies and supply chain | 2 | exact pins + lockfile; 10 audit findings (2 critical, 5 high); build tools in `dependencies`; 5.3 MB vendored agent skills |
| CI/CD and release | 0 | no `.github/`, no tags, version 0.1.0, no LICENSE |
| UX and accessibility | 2 | 1 serious axe violation; clipped Mermaid labels; Plotly theme defects; mobile header uses about 30% of viewport |
| Performance | 2 | Plotly chunk 3.6 MB raw / 1.14 MB gzip; 3 chunks above 500 KB |
| Feature parity | 1 | KaTeX, Mermaid, SVG, media placeholder, structured Plotly only |
| Baseline evidence | 1 | parity checklist never executed; no screenshots; legacy cannot run offline |

Target for "platform RC": every dimension ≥ 4 except Feature parity.

## 4. Findings

Severity: C = critical, H = high, M = medium, L = low. "Verified" = reproduced in this audit.

### Security

**S1 (C, verified) — SVG sanitizer is a blocklist and is bypassable.** `src/renderers/svg/svgAdapter.ts:66-84`. Four payloads pass through unchanged:

1. `<foreignObject><iframe srcdoc="<script>…">` — same-origin script.
2. `href="java&#x09;script:…"` — tab inside the scheme; browsers strip it.
3. `<animate attributeName="href" values="0;javascript:…">` — check reads only the value start.
4. `<style>` — global CSS injection.

This contradicts ADR-0010 ("lesson content is untrusted by default"). Fix: allowlist sanitizer (DOMPurify with SVG profile, `USE_PROFILES: {svg: true, svgFilters: true}`, forbid `foreignObject`, `style`, `animate`/`set` on `href`). Add the 4 payloads as regression tests.

**S2 (H) — Mermaid runs with `securityLevel: 'loose'`.** `mermaidAdapter.ts:58`. Loose enables click callbacks and HTML labels. Use `'strict'` (or `'sandbox'` for imported lessons).

**S3 (H) — Runtime dependency advisories.** `dompurify` (high, XSS via IN_PLACE), `mermaid` (moderate: prototype pollution, CSS injection), `katex` (low). Update mermaid/katex within policy; re-run `npm audit --omit=dev`.

**S4 (M) — Dev-toolchain advisories.** `vitest` and `tinypool` (critical), `vite` (high). Dev-only, but they run on your machine. Update vitest ≥ patched line, vite 7.x patched.

**S5 (M) — No CSP.** Neither `index.html` nor legacy has a Content-Security-Policy. Legacy has 0 SRI attributes on 26 CDN URLs. Add a CSP meta (`script-src 'self'`, no `unsafe-eval`) to the React build.
*Status (gate GB):* fixed for both delivery targets. See [ADR-0015](../architecture/adr/adr-0015-content-security-policy.md): T1 web sends the policy as an HTTP header from `vercel.json`, and T2 offline has a `<meta>` policy with sha256 script hashes. Neither uses `unsafe-eval`. `style-src 'unsafe-inline'` is required by Mermaid, and the ADR records why. The browser check with 0 violations is in [csp-smoke-2026-12-04.md](../testing/csp-smoke-2026-12-04.md).

### Correctness

**B1 (M, verified) — Per-lesson section memory is lost on lesson switch.** Steps: Demo → Quiz; switch to Audit; switch back to Demo. Expected: Quiz. Actual: Introduction, and `ml_section_demo` is overwritten with `"intro"`.
Cause: `usePersistentJsonState` keeps the old state value for one render after the key changes; `App.tsx:79-83` sees an invalid id and writes the fallback into the new key.
Fix: key the state by storage key (derive value from `[key, value]` pair, or remount with `key={lesson.key}`).

**B2 (L) — Side effect inside a state updater.** `usePersistentState.ts:27-31` writes `localStorage` inside `setValue(updater)`. StrictMode calls updaters twice. Harmless now; it breaks if writes become non-idempotent (counters, logs). Move writes to an effect.

**B3 (L) — Effect re-runs every render.** `isValid` is an inline lambda in `App.tsx:48`, so the hook effect re-reads storage on every render. Memoize the predicate.

### UX and accessibility

| ID | Sev | Finding |
|---|---|---|
| U1 | M | axe `aria-prohibited-attr`: `aria-label` on a plain `div` (`.topbar-actions`). Add `role="toolbar"` or remove the label. *Status (gate G4):* fixed with `role="group"`. `toolbar` would promise arrow-key navigation the app does not have. Tested in `App.test.tsx` and by axe in `e2e/a11y.e2e.ts`. |
| U2 | M | Mermaid node labels are clipped ("Canonical sourc", "Rendered SV"). Text width is measured with a font that differs from the render font. *Status (gate G5):* Mermaid's `fontFamily` and `themeVariables.fontFamily` come from `--font-family-sans`, and both are in `secure`, so a diagram cannot change one without the other. Before the fix, the e2e check already passed on host Chromium: gate G1 set `htmlLabels: false`, so labels are SVG text and no longer clipped by a `foreignObject`. Tested in `mermaidAdapter.test.ts` and `e2e/renderers.e2e.ts` (every label fits its node shape, in Chromium and WebKit). |
| U3 | M | Plotly: title clipped at top margin; grid lines pure white on dark theme. Theme layout does not set `gridcolor`, `margin.t`. *Status (gate G5):* cause of the white grid: the lesson's `xaxis: { title }` replaced the whole themed `xaxis`, which had the gridcolor. `font`, `margin`, `xaxis`, `yaxis` and `legend` now merge one level deep, and a titled plot gets a 48px top margin. Colors come from the tokens. Tested in `plotlyAdapter.test.ts` and `e2e/renderers.e2e.ts`. |
| U4 | M | Mobile: header controls stack into 4 rows (about 250 px of 844 px). "Sidebar: expanded" has no effect on mobile. *Status (gate G5):* one row on mobile (menu, breadcrumb, theme toggle). The layout controls, status chip and eyebrow are hidden at 780px or less. Tested in `e2e/ui.e2e.ts` (header at most 96px, toggle on the breadcrumb's row). |
| U5 | M | Mobile drawer: focus does not move into it, no focus trap, background is not `inert`. *Status (gate G5):* focus moves in on open, Tab and Shift+Tab wrap, stray focus is pulled back, and focus returns to the menu button on close. The header and main are `inert` while open, and the closed drawer is `inert` and hidden. Wrap and return do not rely on `inert` (Safari before 15.5 ignores it). Tested in `src/app/shell.test.tsx` (with `inert` removed) and `e2e/ui.e2e.ts`. |
| U6 | L | Theme defaults to dark; `prefers-color-scheme` is ignored. *Status (gate G5):* without a stored choice the theme follows `prefers-color-scheme`, including live changes; a toggle stores an explicit choice. Tested in `src/app/shell.test.tsx` and `e2e/ui.e2e.ts`. |
| U7 | L | Controls show state as text ("Theme: dark") instead of toggle semantics (`aria-pressed`). *Status (gate G5):* "Dark theme" and "Wide content" are `aria-pressed` toggles with fixed names; the sidebar mode is a "Sidebar" group of three `aria-pressed` toggles. Tested in `src/app/shell.test.tsx` and `e2e/ui.e2e.ts`. |
| U8 | L | 404 on `/favicon.ico`. *Status (gate G5):* `index.html` declares a `data:` SVG favicon (allowed by the existing `img-src data:`; CSP unchanged). Tested in `cspPolicy.test.ts` (both builds) and `e2e/ui.e2e.ts` (no 4xx or 5xx response). |
| U9 | L | Display heading size dominates the panel (3 lines for 3 words at 1440 px). *Status (gate G5):* `--font-size-display` is clamp(1.75rem, 1.2rem + 2vw, 2.75rem), and the 11ch limit is gone. Tested in `e2e/ui.e2e.ts` (one line at 1440px). |
| U10 | M | Found in gate G4 (axe `label-content-name-mismatch`, mobile only): the mobile menu button shows "Menu" but was named "Open navigation" (WCAG 2.5.3). *Status (gate G4):* renamed to "Open navigation menu". |

*Gate G5 status (design system).* Design tokens are in `src/styles/tokens.css`, and component CSS uses tokens only, enforced by `tools/analysis/css-token-lint.mjs` in `npm run check` ([ADR-0016](../architecture/adr/adr-0016-design-tokens.md), [design-system.md](../design/design-system.md)). The page background is a solid token, so axe computes contrast: `e2e/a11y.e2e.ts` scans dark and light with no `color-contrast` exception. Review item N8 is closed: `usePersistentState` returns one setter per key (`src/hooks/usePersistentState.test.ts`). The N1 residual risk in ADR-0015 is closed by `contain: paint` on every renderer container (`e2e/renderers.e2e.ts`, `e2e/payloads.e2e.ts`). **Components deferred:** the G5 row lists Button, Toggle, Select, Drawer, Card and Callout. They are not built in this gate. The shell has one instance of most of them, so an abstraction now would be designed from one use. MathLive, quiz and authoring (Phase 2 onward) will be the first screens with repeated controls, and they should shape the component API. Those screens are built directly on the tokens, which is what makes extracting components later a refactor, not a redesign.

### Performance

**P1 (M)** — `plotly.js-dist-min` loads the full Plotly (3.6 MB). Use a partial bundle (`plotly.js-basic-dist-min`, or custom `scatter`/`heatmap`/`surface` as needed).
**P2 (L)** — Mermaid pulls `cynefin` (672 KB) and `cytoscape` (433 KB) chunks. They are lazy, but they are in the deploy payload. Accept, or register only needed diagram types.
**P3 (L)** — `index` chunk 500 KB raw. KaTeX is in the main chunk; lazy-load it with the other renderers.

### Release engineering

| ID | Sev | Finding |
|---|---|---|
| R1 | H | No CI. `npm run check` runs only by hand. Add GitHub Actions: `npm ci && npm run check` on PR and main. |
| R2 | H | No e2e tests. The top risks (R-001…R-004 MathLive iPhone) need Playwright + WebKit, plus a manual real-device gate.  *Status (gate G4):* Playwright (Chromium and WebKit, desktop and mobile) runs against both targets in the CI job `e2e`; see [e2e.md](../testing/e2e.md). The MathLive real-device gate stays with the MathLive phase. |
| R3 | M | No coverage measure. Add `@vitest/coverage-v8`; set a floor (e.g. 80% lines on `src/renderers`). |
| R4 | M | No LICENSE. Default is "all rights reserved". |
| R5 | M | No tags or CHANGELOG. Version stays 0.1.0 through 16 PRs. |
| R6 | L | `vite` and `@vitejs/plugin-react` are in `dependencies`; move to `devDependencies`. |
| R7 | L | `.agents/` vendors 5.3 MB of third-party skill code (7 skills) into the product repo. Move to a separate repo or ignore it. |
| R8 | L | Stale: no commits since 2026-07-25; 5 majors behind (vite 8, vitest 5, mermaid 12, plotly 4, katex 0.19). Pins are correct; plan one upgrade window. |

### Legacy baseline v4.9.22 (reference only — do not fix)

| Metric | Value |
|---|---|
| Module size | 7,863 lines, 449 KB |
| `innerHTML` writes | 147 |
| `new Function` sites | 10 (Arquero, JSXGraph, Explore) |
| Empty `catch` blocks | 168 |
| CDN URLs | 26; 3 unversioned or `@latest` (MathLive, JSXGraph, Arquero) |
| SRI / CSP | 0 / none |
| `aria-*` attributes | 13 |
| ML_TRACKER | absent in v4.9.22 |

These numbers explain why the migration is the right call. They are also the migration's backlog.

## 5. Emergent-property warnings

- **E1 — Shared state across runtimes.** React and legacy use the same keys (`ml_lesson`, `ml_section_*`, `ml_theme_v1`) with the same JSON encoding. On one origin, React writes `ml_lesson = "audit"`; legacy reads it and has no such lesson. Result: cross-runtime boot failure. Namespace React keys (`mlr_*`) until Phase 3 owns migrations.
- **E2 — Sanitizer drift.** Each adapter has its own sanitizer (SVG, Mermaid). Security becomes the weakest adapter. Use one shared sanitizer service.
- **E3 — Documentation inflation.** 352 KB of docs for 300 KB of source. Docs claim "hardened" for adapters that S1 shows are bypassable. Docs without executable gates drift from truth. Turn each claim into a test.
- **E4 — Agent-generated work without CI.** 16 PRs in one day, merged with no automated gate. Code-agent output is the input that most needs a machine gate.
- **E5 — Two parity targets in conflict.** Visual parity (plan A) and UX redesign (your goal) cannot both be acceptance criteria. Pick behavioral parity as the invariant; let visuals change.

## 6. Plan to "platform RC"

Order is by dependency. Each gate has a pass condition.

| Gate | Work | Pass condition |
|---|---|---|
| G0 Decisions | ADR-0012 delivery target (static vs single-file offline); ADR-0013 parity = behavioral; license | 3 ADRs merged |
| G1 Security | S1, S2, S3, S5; shared sanitizer (E2); payload test corpus | 0 bypass in corpus; `npm audit --omit=dev` = 0 high/critical |
| G2 Correctness | B1–B3; namespaced keys (E1) | regression test for B1 passes |
| G3 CI | GitHub Actions running `check` + coverage + audit; branch protection on main | red PR cannot merge |
| G4 E2E | Playwright (Chromium + WebKit, mobile viewports); axe in e2e | 0 serious axe; screenshots stored as baselines |
| G5 Design system | Tokens (color, type scale, spacing, radius, motion), components (Button, Toggle, Select, Drawer, Card, Callout), dark/light from `prefers-color-scheme` | U1–U9 closed; all screens use tokens only |
| G6 Performance budget | Partial Plotly bundle; budget in `bundle:report` fails the build | main chunk < 250 KB gzip; Plotly chunk < 400 KB gzip. *Status (gate G6):* entry 86.2 KiB gzip, Plotly 353.8 KiB gzip (CI). `perf-budget.json` limits every chunk and T2, and `npm run bundle:report` fails `check` on a breach. N5: T2 8.49 MiB → 5.91 MiB. See [perf-budget.md](../testing/perf-budget.md) and ADR-0017. |
| G7 Release | CHANGELOG, semver tag `v0.2.0-rc.1` | tag on main after G1–G6 |

After G7, continue Phase 2 (MathLive first — it carries 4 of the 5 critical risks), then Phases 3–5 directly in the new design system.

## 7. Verification log

| Command / probe | Result |
|---|---|
| `sha256sum -c legacy/.../SHA256SUMS` | 6/6 OK |
| `npm run typecheck` | pass |
| `npm run safety:guard` | pass (does not detect S1) |
| `vitest run` | 12 files, 69 tests, pass |
| `vite build` | pass; 3 chunks > 500 KB |
| `npm audit` | 10 (1 low, 2 moderate, 5 high, 2 critical) |
| axe-core 4, desktop / mobile | 1 serious / 0 |
| SVG payload probe (jsdom) | 4/4 bypass |
| Lesson-switch probe | section memory lost |
| Legacy runtime | not executed — CDNs blocked in audit sandbox |
