# End-To-End Tests (Gate G4)

Gate G4 from `docs/audit/2026-12-04-software-audit.md` (finding R2). It also closes review items N1, N2, N3 and N6, and fixes U1 and U10. Gate G5 adds `ui.e2e.ts` and `renderers.e2e.ts`, the light-theme axe scan, and the N1 paint-containment tests.

## Run

```bash
npm run build          # both targets
npm run test:e2e       # builds the payload fixture, then runs Playwright
npm run e2e:docker     # the same, inside the CI container image (needs Docker)
```

Local WebKit runs need the host libraries Playwright lists (`npx playwright install-deps webkit`). The CI container already has them.

## Projects And Targets

| Project | Browser | Viewport |
| --- | --- | --- |
| `chromium-desktop` | Chromium | 1440×900 |
| `chromium-mobile` | Chromium (Pixel 7 profile, touch) | 390×844 |
| `webkit-desktop` | WebKit | 1440×900 |
| `webkit-iphone` | WebKit (iPhone 15 profile, touch) | 393×659 |

Every spec runs in every project. `playwright.config.ts` sets `colorScheme: 'dark'`: since U6 (gate G5) the theme follows the OS, so every test starts dark, and light-theme tests use `page.emulateMedia`. Specs run against both delivery targets (ADR-0012 rule 4):

- **T1 web**: `dist/` served by `vite preview` on port 4173. `vite.config.ts` sets `preview.headers` to `webResponseHeaders()` from `tools/build/csp.mjs`, the same headers `vercel.json` sends. `src/security/cspPolicy.test.ts` checks that they are equal.
- **T2 offline**: `dist-offline/index.html` opened through `file://`.

The payload fixture (`e2e/fixtures/payloads/`) is built by `e2e/build-fixtures.mjs` with the real `vite.config.ts`, once per target. T1 is served by `vite preview` on port 4174, and T2 runs from `file://`. It is never part of `dist/` or `dist-offline/`.

## What Each Spec Proves

The auto fixture in `e2e/support/fixtures.ts` makes every test fail on any `securitypolicyviolation` event, any CSP console message, any uncaught page error or any dialog. `playwright.config.ts` sets `bypassCSP: false` explicitly, because these assertions depend on it.

| Spec | Proves |
| --- | --- |
| `smoke.e2e.ts` | The app mounts. Section switch, lesson switch and per-lesson section memory (B1) work in a real browser. The theme toggle switches and persists across reload. **N6**: on T2, the smoke flow (including KaTeX, Mermaid and Plotly) makes 0 requests outside `file:`, `data:`, `blob:` and `about:`. |
| `a11y.e2e.ts` | axe: 0 serious and 0 critical violations, and 0 serious or critical *incomplete* results, on the main screen, in the dark and the light theme. There is no exception: since gate G5 the background is a solid surface token, so axe computes `color-contrast`. Light comes from `page.emulateMedia({ colorScheme: 'light' })` (U6). |
| `payloads.e2e.ts` | **N3**: the 4 S1 payloads go through the real `SvgBlock` → `svgAdapter` → `sanitizeSvg`. Every remaining link is clicked. No script runs (`window.__pwned` stays unset), the document does not navigate, and there are no frames, no dialogs and no off-origin requests. **N2**: 3 Mermaid `classDef` breakout payloads (`}body{display:none}`, `}*{visibility:hidden}`, `}#root{display:none}`). `body`, `main` and `.topbar` stay visible, with `display` ≠ `none` and `visibility` = `visible`. A control diagram proves that Mermaid really rendered. **N1**: each N1 payload (a plain `position:fixed;inset:0;z-index:…`, a bad-url token, a newline inside a string, a comment inside a fake quote) is not `fixed`, does not cover the viewport, and does not cover the header. **N1 paintOverflow** (gate G5): an 8000px shape with `overflow="visible"` hits no point outside its block. |
| `csp-negative.e2e.ts` | Positive controls for the listeners. An injected inline `<script>` is blocked, with exactly 1 `script-src-elem` violation, on T1 and T2. On T2, `fetch('http://example.com/')` is blocked, with exactly 1 `connect-src` violation and 0 completed http(s) requests. This proves that the listeners work on `file://`. |
| `ui.e2e.ts` | Gate G5. U6: with no stored choice the theme follows `prefers-color-scheme`. U7: `aria-pressed` toggles and the "Sidebar" group. U8: a `data:` favicon and no 4xx or 5xx response. U9 (desktop): the heading is one line. U4 (mobile): the header is one row, at most 96px. U5 (mobile): the drawer takes focus, Tab and Shift+Tab stay in it, Escape returns focus to the menu button, and the closed drawer has no tab stops. Reduced motion (mobile): the drawer's transition is 0s with `prefers-reduced-motion`, above 0 without. |
| `renderers.e2e.ts` | Gate G5. U2: every Mermaid node label fits inside its node shape. U3: the Plotly title is inside the plot, and the grid stroke equals `--color-border`. Plotly title text equals `--color-text` in dark, and again after a toggle to light. N1: every renderer container's computed `contain` includes `paint`. |
| `screenshot.e2e.ts` | Pixel baseline of the main screen, one per project, on T1. |
| `perf.e2e.ts` | Gate G6. Time to the first visible `<h1>`, the median of 5 cold loads, on T1 and T2, `chromium-desktop` only. The limit is in `perf-budget.json`. See [perf-budget.md](perf-budget.md). |

## Screenshot Baselines

Baselines live in `e2e/__screenshots__/<project>/main.png`. **They are made only in the CI container** (`mcr.microsoft.com/playwright`, at the same version as `@playwright/test`). Fonts and rasterization differ between hosts, so a baseline made on a developer machine is never committed.

- `playwright.config.ts` sets `updateSnapshots: 'none'`. Without it, Playwright's local default silently writes missing baselines.
- When the CI `e2e` job fails, it re-renders `screenshot.e2e.ts` with `--update-snapshots=all` in the container and uploads the result as the `baseline-candidates` artifact. The job stays red. To accept the candidates, a person reviews the PNGs, commits them, and pushes:

  ```bash
  gh run download <run-id> -n baseline-candidates -D e2e/__screenshots__
  ```

- `npm run e2e:update-baselines` runs the same image through Docker (`tools/e2e/docker.sh --update-snapshots`). The script refuses to run if the image tag differs from the pinned `@playwright/test` version.

Upgrading Playwright: bump `@playwright/test`, the image tag and digest in `.github/workflows/ci.yml` and `tools/e2e/docker.sh`, and regenerate every baseline from CI.

## Review Items Closed

| Item | Decision | Evidence |
| --- | --- | --- |
| N1 | Strip `position`, `inset*`, `top`, `right`, `bottom`, `left` and `z-index` from every SVG `style` attribute (`src/security/sanitizeSvg.ts`). It fails closed: if positioning text survives the split (even inside quotes), or the style contains a comment (`/*`) or `\n`, `\r` or `\f`, the whole attribute is dropped (PR #24 review B1). The residual risk is recorded in ADR-0015. | `svgPayloads.test.ts` "N1 positioning styles"; `payloads.e2e.ts` N1 |
| N2 | No code change was needed: all 3 variants leave the page visible in Chromium and WebKit with Mermaid 11.17.2. The tests stay as regression tests. | `payloads.e2e.ts` N2 |
| N3 | The S1 corpus now also runs in real Chromium and WebKit. | `payloads.e2e.ts` N3 |
| N6 | T2 from `file://` makes 0 network requests. | `smoke.e2e.ts` N6, `csp-negative.e2e.ts` |
