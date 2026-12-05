# Performance Budget (Gate G6)

Gate G6 from `docs/audit/2026-12-04-software-audit.md` section 6. Pass condition: main chunk < 250 KB gzip, Plotly chunk < 400 KB gzip, and a budget in `bundle:report` that fails the build. It also closes item N5, the T2 offline file at about 8.5 MB. The Plotly decision is [ADR-0017](../architecture/adr/adr-0017-plotly-partial-bundle.md).

## Before And After

Every "after" number comes from CI. The source is the `bundle-sizes` line of `npm run bundle:report` in the `check` job and the `perf` lines of the `e2e` job, from run [47478824845](https://github.com/ErChulo/mathlesson/actions/runs/47478824845) on commit 0fbdd2e. The "before" numbers come from a local build of main 223b263. The build is deterministic, so CI gives the same bytes. gzip uses Node's default level.

| | Before G6 | After G6 |
| --- | ---: | ---: |
| T2 `dist-offline/index.html` | 8,897,927 B (8.49 MiB) | 6,201,655 B (5.91 MiB) |
| T2 gzip | 3,067 KiB | 2,276.5 KiB |
| T1 entry chunk (initial load) | 524 KiB / 162 KiB gzip | 268.0 KiB / 86.2 KiB gzip |
| T1 Plotly chunk (lazy) | 3,636 KiB / 1,140 KiB gzip | 1,019.7 KiB / 353.8 KiB gzip |
| T1 KaTeX | in the entry chunk | lazy chunk, 255.2 KiB / 75.8 KiB gzip, plus its CSS and fonts |

Two changes made this:

1. **Partial Plotly** (ADR-0017): `plotly.js-basic-dist-min@2.32.0` replaced `plotly.js-dist-min@2.32.0`.
2. **Lazy KaTeX on T1.** `KaTeXBlock` → `katexAdapter` loads `src/renderers/katex/katexRuntime.ts` (KaTeX, `katex.min.css` and its fonts) through `import()` on the first KaTeX mount. Plotly and Mermaid were already lazy. A renderer loads only when a section that uses it mounts. On T2, `vite-plugin-singlefile` inlines every dynamic import, so lazy loading does not shrink the file there (ADR-0012). It still works from `file://`: the e2e smoke flow renders KaTeX, Mermaid and Plotly on T2 with 0 network requests and 0 CSP violations.

The CSP is unchanged: `tools/build/csp.mjs` and `vercel.json` have no diff. The screenshot baselines are unchanged: the baseline screen has no renderers, and locally the branch renders the same bytes as main.

What G6 does **not** reduce: Mermaid (about 2.5 MB of T2 in lazy diagram chunks) and the three KaTeX font formats inlined in T2. Each needs its own decision.

## T2 Size After Gate G7b (Third-Party Notices)

The notices ([ADR-0014](../architecture/adr/adr-0014-license-mit.md)) are 167,061 bytes of text inside T2. Measured by `npm run bundle:report`:

| | Before G7b | After G7b | Limit |
| --- | ---: | ---: | ---: |
| T2 `dist-offline/index.html` | 6,201,655 B | 6,368,893 B | 6,512,640 B |
| T2 gzip | 2,276.5 KiB | 2,295.3 KiB | 2,391 KiB |

No limit changed, so `perf-budget.json` has no new log entry. The headroom left on `offline.totalBytes` is 143,747 B (2.2%). T1 chunks are unchanged: the T1 notices are a separate file that the app never loads.

## The Budget File

`perf-budget.json`, at the repository root, holds every limit:

| Key | What it limits |
| --- | --- |
| `web.chunks.entry` | The T1 entry chunk, minified and gzip |
| `web.chunks.plotly` | The lazy chunk that holds `plotly.js-basic-dist-min` |
| `web.chunks.katex` | The lazy chunk that holds `katex` |
| `web.chunks.mermaidCore` | The lazy `mermaid.core` chunk |
| `web.chunks.other` | Every other chunk, each one (Mermaid diagrams, cytoscape, shared helpers). No chunk is unbudgeted. |
| `web.initialGzipBytes` | The sum of gzip sizes of the entry and its static imports: what the browser must fetch before the first render |
| `offline.totalBytes`, `offline.totalGzipBytes` | The T2 file |
| `runtime.firstHeadingMedianMs` | The e2e runtime check below |
| `log` | One entry per limit change: `date`, `key`, `from`, `to`, `reason` |

## `npm run bundle:report`

This is the last step of `npm run check`, so it runs in CI on Node 22 and Node 26. It reads:

- `dist/.vite/chunks.json`, written by `tools/build/chunk-map-plugin.mjs` during `build:web`. For each JS chunk it records whether the chunk is the entry, its static and dynamic imports, and the npm packages whose code it holds.
- every chunk file in `dist/`, and `dist-offline/index.html`.
- `perf-budget.json`.

It prints every chunk with its minified and gzip size, its budget category, and whether it is in the initial load. Then it prints the T1 initial-load total, the T1 total and the T2 total, plus one `bundle-sizes {…}` JSON line for tooling. It exits 1 when any of these holds:

- a chunk is over its minified or gzip limit;
- the initial load is over `web.initialGzipBytes`;
- T2 is over either total;
- `katex`, `mermaid` or `plotly.js-basic-dist-min` is in the initial load (the entry chunk or anything it imports statically);
- the entry, KaTeX, Plotly or `mermaid.core` chunk is missing, or appears more than once;
- the log does not match the limits (next section).

The rules are in `tools/analysis/bundle-budget.mjs`, and `src/perf/bundleBudget.test.ts` tests them with fixtures.

## Changing A Limit (Raise-Only With A Reason)

The limits work like the coverage floors in `vite.config.ts`: a number never changes silently. `checkBudgetLog` fails `npm run check` unless all of these hold:

- every limit has at least one log entry;
- the last entry's `to` equals the limit;
- each entry's `from` equals the previous entry's `to` for that key (`null` for the first);
- each entry has a `YYYY-MM-DD` date and a non-empty reason.

Editing a number without a log entry fails: `offline.totalBytes is 6512641 but its last log entry says 6512640`. To raise a limit, add an entry that says why, with the measurement behind it. For example, if a Mermaid upgrade grows `mermaid.core` past its limit:

```json
{ "date": "2027-02-01", "key": "web.chunks.mermaidCore.maxGzipBytes", "from": 165888, "to": 175104,
  "reason": "mermaid 11.17.2 -> 11.18.0 adds 8 KiB gzip to mermaid.core (CI run 123, bundle-sizes). Accepted: security fix." }
```

A raise is reviewed in its PR like any other change. A limit may also be lowered, after a saving, with a log entry in the same way.

## How The Limits Were Set

The limits come from CI, not from a developer machine:

- **Sizes:** the CI-measured value + 5%, rounded up to the next KiB. The build is deterministic. The 5% covers small, legitimate changes such as a patch upgrade or a little more app code, without allowing another renderer into the bundle.
- **Runtime:** 3 × the slowest CI median, rounded up to the next 100 ms. That is generous on purpose: shared CI runners vary.

Both audit ceilings hold, and a test (`bundleBudget.test.ts`) keeps them: `web.chunks.entry.maxGzipBytes` < 250,000 and `web.chunks.plotly.maxGzipBytes` < 400,000.

## Runtime Check: Time To The First Visible Heading

`e2e/perf.e2e.ts` runs on `chromium-desktop` only (the other projects skip it), against T1 and T2:

1. An init script, which runs before any page script and is exempt from the CSP, polls once per animation frame. It records `performance.now()`, the time since navigation start, at the first frame where the main screen's `<h1>` has a non-zero box and is `visibility: visible`.
2. The test does this for **5 cold loads**, each in a new browser context (empty cache, empty storage).
3. It compares the **median** with `runtime.firstHeadingMedianMs`, attaches all 5 samples to the report, and logs `perf {"target":…,"samples":[…],"medianMs":…}`.

The median of 5 ignores one or two slow outliers, so one stalled load does not fail the build. Measured values: 

| Target | CI samples (ms), run 47478824845 | Median | Local (dev machine) median |
| --- | --- | ---: | ---: |
| T1 | 63, 61, 59, 61, 79 | 61 | 151 |
| T2 | 624, 622, 629, 567, 576 | 622 | 1,461 |

The limit is 1,900 ms: 3 × 622, rounded up. T2 is slower because the browser parses the whole 6 MB file, renderers included, before the first render.

## Files

| File | Role |
| --- | --- |
| `perf-budget.json` | Limits and their log |
| `tools/analysis/bundle-budget.mjs` | Budget rules (pure functions) |
| `tools/analysis/report-renderer-bundles.mjs` | `npm run bundle:report`: measures, prints, fails |
| `tools/build/chunk-map-plugin.mjs` | Writes `dist/.vite/chunks.json` (also read by the notices step) |
| `src/perf/bundleBudget.test.ts` | Tests for the rules and the log, and the audit ceilings |
| `src/renderers/plotly/plotlyBundleSupport.test.ts` | Lessons use only what the Plotly bundle has (ADR-0017) |
| `e2e/perf.e2e.ts` | Runtime check |
