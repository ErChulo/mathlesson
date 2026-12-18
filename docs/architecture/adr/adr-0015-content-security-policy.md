# ADR-0015: Content Security Policy For Both Delivery Targets

Status: Accepted; `media-src` amended by ADR-0035

Date: 2026-12-04

Decided by: repository owner (gate GB, audit finding S5; closes gate G1).

## Context

Audit finding S5: the React build had no Content-Security-Policy. ADR-0012 defines two delivery targets that need different delivery mechanisms:

- **T1 web** (`npm run build:web`, `dist/`): chunked ES modules deployed to Vercel. The CSP can be an HTTP header.
- **T2 offline** (`npm run build:offline`, `dist-offline/index.html`): one self-contained file opened from `file://`. There is no server, so the CSP must be a `<meta http-equiv>` tag, and every script is inline.

Before choosing `style-src`, we measured what each renderer writes inline. Method: the real renderers ran in headless Chrome under a strict policy (`script-src 'self'; style-src 'self'`), and every `securitypolicyviolation` event was recorded.

| Renderer | Inline sources under `style-src 'self'` | Hashable? |
| --- | --- | --- |
| KaTeX 0.16.47, `renderToString` + `innerHTML` (current adapter) | 34 `style-src-attr` violations for two formulas: `style="height:…; vertical-align:…"` on spans. The values vary per formula. | No. Attribute hashes need `'unsafe-hashes'`, and the set of values is unbounded. `katex.render()`, which writes through CSSOM, gave 0 violations. |
| Mermaid 11.17.2, 14 diagram keywords | `style-src-elem`: a `<style>` element per diagram, scoped to `#<diagramId>`. Mermaid writes it into the live DOM *inside* `mermaid.render()` to measure text. `style-src-attr`: several hundred `style=""` writes through d3 `setAttribute`. The mindmap layout (cytoscape) adds one more `<style>`. | No. The content depends on the diagram id, the theme and the diagram, and it is written inside the library before the adapter sees the output. |
| Plotly 2.32.0 (`plotly.js-basic-dist-min`) (measurements taken with plotly.js-dist-min 2.32.0, before ADR-0017; not re-measured) | At import, Plotly creates an empty `<style id="plotly.js-style-global">` and calls `sheet.insertRule`. When the element is blocked, `sheet` is `null` and **the import throws**. With the empty-string hash (`sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=`) the import works, but `newPlot` adds 2 more `<style>` elements. | Partly (static text), but see the decision below. |
| SVG (sanitized by `src/security/sanitizeSvg.ts`) | 0 | Not needed |
| Scripts | 0 `script-src` violations. No renderer needs `eval` or `Function`. | Not needed |

## Decision

`tools/build/csp.mjs` is the single source of the policy. `vercel.json` must equal it, and the offline meta tag is generated from it.

### T1 web: HTTP header (`vercel.json`, every route)

```
default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; frame-ancestors 'none'
```

`vercel.json` also sends `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.

### T2 offline: `<meta http-equiv="Content-Security-Policy">`

```
default-src 'none'; script-src 'sha256-<one hash per inline script, computed at build>'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'
```

The meta tag is placed right after `<meta charset>`, before any script, style or link. The build step `tools/build/csp-plugin.mjs` (`closeBundle`) hashes every inline `<script>`, injects the tag, and then re-verifies the file.

### Reasons, per directive

| Directive | T1 | T2 | Why |
| --- | --- | --- | --- |
| `default-src` | `'none'` | `'none'` | Deny by default: workers, manifests, prefetch and anything not listed. |
| `script-src` | `'self'` | sha256 hashes | T1 loads only its own chunks. T2 has no origin to trust, so each inline script is allowed by its exact hash. **No `'unsafe-eval'` and no `'unsafe-inline'`** in either target. |
| `style-src` | `'self' 'unsafe-inline'` | `'unsafe-inline'` | See below. T2 has no `'self'` because all CSS is inlined. |
| `img-src`, `font-src` | `'self' data:` | `'self' data:` | KaTeX fonts and other assets are `data:` URIs in T2 and files in T1. No remote hosts (ADR-0012 rule 2). |
| `media-src` | `'self' data:` | `'self' data:` | `MediaBlock` sets `<video src>`. Without this, `default-src 'none'` would block bundled videos. Remote videos are blocked, as ADR-0012 rule 2 intends. |
| `connect-src` | `'none'` | `'none'` | Nothing fetches at runtime. In T1, `import()` and `modulepreload` are governed by `script-src`, not `connect-src`. |
| `object-src`, `base-uri`, `form-action`, `frame-src` | `'none'` | `'none'` | No plugins, no `<base>` hijacking, no form posts, no frames. |
| `frame-ancestors` | `'none'` | (absent) | **Browsers ignore `frame-ancestors` in a `<meta>` policy**, as they do `report-uri` and `sandbox`. Only the T1 header can stop the page from being framed. T2 has no CSP protection against framing. A `file://` page can be framed only by another local file, which is accepted. |

### Why `style-src` needs `'unsafe-inline'`

1. **Mermaid** writes `<style>` elements and `style=""` attributes that are unique to each diagram, during `mermaid.render()` and in the live document. Their content is not known at build time, so it cannot be hashed. A nonce is not possible either: T2 is a static file, and T1 is static hosting with no per-response server code. **This is the reason `'unsafe-inline'` cannot be removed today.** It applies to both `style-src-elem` and `style-src-attr`.
2. **Plotly** creates `<style>` elements at import and in `newPlot`. On its own this could be hashed, but see point 3.
3. **Hashes and `'unsafe-inline'` cannot be combined.** In CSP Level 2 and later, the presence of any hash or nonce in a directive makes browsers *ignore* `'unsafe-inline'` in that directive. Adding Plotly's hashes next to the `'unsafe-inline'` that Mermaid needs would break Mermaid. So `style-src` lists no hashes.
4. **KaTeX** `style=""` attributes would also need `'unsafe-inline'` with the current adapter, which uses `renderToString` and `innerHTML`.

**Residual risk.** `'unsafe-inline'` for styles permits *CSS* injection only. Script injection stays blocked by `script-src`. The usual CSS exfiltration channel, attribute selectors that load a `url()`, is closed: `img-src` and `font-src` allow only `'self'` and `data:`, and `connect-src` is `'none'`. So an injected style cannot send data to a third-party host. The allowlist SVG sanitizer from gate G1 (#21, `src/security/sanitizeSvg.ts`) is a second layer, and this gate does not change it. It removes `<style>` elements from lesson SVG. It also removes any `style=""`, `fill` or other CSS attribute, and any Mermaid `<style>`, whose CSS can load a resource (`url()` to a non-fragment, `@import`, `image()`, or CSS escapes).

**Positioning (gate G4, review item N1).** `'unsafe-inline'` also lets a `style=""` attribute place an element anywhere on the screen. An outer `<svg style="position:fixed;inset:0;z-index:…">` in a lesson would cover the whole app, which allows UI redress or blocking every control. Since G4, `sanitizeSvg` removes `position`, `inset`, `inset-*`, `top`, `right`, `bottom`, `left` and `z-index` declarations from every SVG `style` attribute, for lesson SVG and Mermaid output alike. SVG drawing does not need them, because CSS positioning does not apply inside SVG. The split into declarations is not a full CSS tokenizer, so the rule **fails closed** (PR #24 review B1). If a positioning name followed by `:` still appears anywhere in the kept text, quotes included, the whole `style` attribute is dropped. A style that contains a comment (`/*`), checked before the split, or `\n`, `\r` or `\f`, which end CSS strings early, is also dropped whole. Bypasses that the fail-closed rule catches: `fill:url(#a"x);position:fixed` (a bad-url token ends at `)`), a newline inside a quoted value, and `fill:url(#a"x);position/**/:fixed` (a comment inside the fake quote, review round 2). Tests: `src/security/svgPayloads.test.ts` ("N1 positioning styles") and `e2e/payloads.e2e.ts` in Chromium and WebKit.

*Residual risk, closed in gate G5:* an outer `<svg>` could still paint outside its block through a large `width` or `height`, `transform`, or `overflow: visible`. Every renderer container (`.katex-block`, `.mermaid-block`, `.svg-block`, `.media-block`, `.plotly-block`) now has `contain: paint`, so its content is clipped to the block and the block is the containing block for any positioned descendant. Tests: `e2e/renderers.e2e.ts` (each container's computed `contain` includes `paint`) and `e2e/payloads.e2e.ts` ("N1 paintOverflow": an 8000px shape with `overflow="visible"` hits no point outside its block). The paintOverflow test already passed before the change, because the blocks' `overflow-x: auto` also clips. Containment makes the guarantee independent of the overflow setting.

**Mermaid `classDef` breakout (gate G4, review item N2).** Mermaid copies `classDef` values into the diagram's `<style>`, which the sanitizer keeps for Mermaid. Three values that try to close the scoped rule and hide the page (`}body{display:none}`, `}*{visibility:hidden}`, `}#root{display:none}`) leave the page visible with Mermaid 11.17.2 in Chromium and WebKit (`e2e/payloads.e2e.ts`). There is no code change. If a Mermaid upgrade makes that test fail, the fix is to scope each `<style>` rule to `#<diagramId>` inside `sanitizeSvg`.

**Path to removing `'unsafe-inline'`:**
1. Switch the KaTeX adapter to `katex.render()`, which writes through CSSOM. Measured: 0 violations.
2. Move Mermaid out of the live render path: pre-render at authoring time, or rewrite its output into `adoptedStyleSheets` and CSSOM.
3. Hash Plotly's static `<style>` text, or load a partial Plotly bundle (gate G6) and re-measure.

Step 1 alone does not tighten the policy while step 2 is open, so it is not done in this gate.

## Enforcement

- **Build** (`vite.config.ts` → `tools/build/csp-plugin.mjs`). The build fails if:
  - an inline script in T2 has no matching hash in `script-src`
  - T2 has an external `<script src>` or a stylesheet or preload link
  - either target has an inline event handler (`on*=`)
  - the T2 meta tag is missing, duplicated, not equal to the policy module, or placed after a script, style or link
  - T1 `dist/index.html` has an inline script
  - the CSP header in `vercel.json` differs from `cspHeader('web')`
- **Safety guard** (`npm run safety:guard` → `tools/analysis/csp-lint.mjs`). It lints the policy module for both targets, every CSP header in `vercel.json`, and any CSP meta tag in the source `index.html`. A source is accepted only if it is `'self'` or `'none'`, a sha hash (`script-src` only), `data:` (`img-src`, `font-src` and `media-src` only), or `'unsafe-inline'` (`style-src` only). So `'unsafe-eval'`, `'wasm-unsafe-eval'`, `'unsafe-hashes'`, `*`, wildcard hosts, host sources and bare schemes (`https:`, `blob:`, …) all fail. `default-src`, `object-src`, `base-uri`, `form-action` and `frame-src` must be `'none'`.
- **Tests.** `src/security/cspPolicy.test.ts` covers the policy strings, hashing, injection, negative cases, and the built `dist/index.html`, `dist-offline/index.html` and `vercel.json`. `src/security/safetyGuard.test.ts` has one test per forbidden source. In `npm run check`, the build now runs before the tests, so the tests read real build output.
- **Browser proof in CI** (gate G4, `npm run test:e2e`, job `e2e`). Every Playwright test, in Chromium and WebKit, desktop and mobile, and on both targets, fails on any `securitypolicyviolation` event or CSP console message. `use.bypassCSP` is set to `false` explicitly. T1 runs under `vite preview` with `webResponseHeaders()`, which equals `vercel.json`. Positive controls prove that the listener works: an injected inline script gives exactly 1 `script-src-elem` violation, and on T2 a `fetch` gives exactly 1 `connect-src` violation. **axe scope:** since gate G5, the e2e axe scan covers the dark and the light theme. See `docs/testing/e2e.md`.
- **Manual browser proof** (`npm run csp:smoke`, not in CI). This loads both targets in headless Chrome: T1 with the exact `vercel.json` headers, and T2 from `file://`. For each target it loads the app and a fixture with KaTeX, the 14 Mermaid diagram keywords the adapter allows, Plotly and SVG. It counts `securitypolicyviolation` events and DevTools console CSP messages, and checks that an injected inline `<script>` is blocked. The result is recorded in `docs/testing/csp-smoke-2026-12-04.md`.

## Consequences

- Any new renderer or dependency must render with no CSP violation in `npm run csp:smoke` before it merges. Anything that needs `eval`, remote hosts or new inline scripts is refused, or it requires a new ADR.
- A renderer that writes inline styles is covered by `'unsafe-inline'`, but it may block the path to removing it. Prefer CSSOM.
- Vercel must serve `vercel.json` unchanged. If T1 is ever hosted elsewhere, that host must send the same headers. A meta-only policy would lose `frame-ancestors`.
- The offline file is about 8.9 MB (3.1 MB gzip) until gate G6 partial bundles land.

**Update 2026-12-18 (ADR-0038):** `img-src`, `connect-src`, `form-action` and `frame-src` now allow `https:` and `http:`, so the table and residual-risk text above, which describe them as closed, no longer hold. The policy module `tools/build/csp.mjs` is the source of truth.
