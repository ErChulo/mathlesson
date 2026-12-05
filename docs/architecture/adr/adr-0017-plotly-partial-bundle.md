# ADR-0017: Plotly Partial Bundle

Status: Accepted

Date: 2026-12-04

Decided by: repository owner (gate G6, `docs/audit/2026-12-04-software-audit.md` section 6 and item N5).

Supersedes: the Plotly row and the "3D surface support" rationale of [ADR-0011](adr-0011-renderer-bundle-budget-policy.md).

## Context

The audit's G6 row asks for a partial Plotly bundle, with a Plotly chunk under 400 KB gzip. Item N5: the T2 offline file was about 8.5 MB. The full `plotly.js-dist-min@2.32.0` was its largest part. ADR-0011 kept the full bundle only to keep 3D `surface` traces open for a later Plotly Explore plan. No lesson uses them.

**What the lessons and the adapter use** (grep of `src/app/phaseOneData.ts` and `src/renderers/plotly/plotlyAdapter.ts`, 2026-12-04):

| Kind | Used |
| --- | --- |
| Trace types | `scatter` (one trace, `mode: 'lines+markers'`) |
| Layout from lessons | `title`, `height`, `xaxis.title`, `yaxis.title` |
| Layout from the adapter | `font`, `margin`, `paper_bgcolor`, `plot_bgcolor`, `xaxis`/`yaxis` colors, `legend` |
| Config | `displayModeBar`, `responsive` |
| API calls | `newPlot`, `react`, `relayout`, `purge`, `Plots.resize` |
| 3D | none from lessons; before G6 the theme relayout wrote `scene.*` keys |

**Sizes measured by the CI `check` job.** These numbers come from `npm run bundle:report`, `bundle-sizes` line; gzip at Node's default level, as the pre-G6 report used.

| | Full `plotly.js-dist-min` | `plotly.js-basic-dist-min` |
| --- | ---: | ---: |
| Plotly chunk, minified | 3,636 KiB | 1,019.7 KiB |
| Plotly chunk, gzip | 1,140 KiB | 353.8 KiB |
| T2 `dist-offline/index.html` | 8,897,927 B | 6,201,655 B |

The "full" column was measured locally on main (223b263) before G6. The build is deterministic, so CI gives the same bytes.

The saving is 2,696,272 bytes (about 2.7 MB, 30%) in T2 and about 2.6 MB (72%) in the lazy Plotly chunk. That is not a small saving, so this ADR replaces the full bundle.

## Decision

1. Ship **`plotly.js-basic-dist-min@2.32.0`**, exact pin. It is the same Plotly version, built by Plotly, with the `scatter`, `bar` and `pie` traces and the core layout components (axes, legend, title, annotations, shapes, images, sliders, update menus). It replaces `plotly.js-dist-min` in `dependencies`, so there is no net new runtime dependency. A custom bundle was rejected: it needs the 88 MB `plotly.js` source package and its own build step, for a saving the basic bundle already gives.
2. **The adapter refuses what the bundle cannot draw.** `PLOTLY_BUNDLE_TRACE_TYPES` (`bar`, `pie`, `scatter`) and `PLOTLY_UNSUPPORTED_LAYOUT_KEYS` (`scene`, `geo`, `mapbox`, `polar`, `ternary`, `smith`, also numbered, such as `scene2`) are exported from `plotlyAdapter.ts`. `validate` returns `plotly-unsupported-trace` before Plotly loads. A trace with no `type` counts as `scatter`, as in Plotly.
3. **The theme relayout no longer writes `scene.*` keys**, since there is no 3D subplot to theme.

## Enforcement

`src/renderers/plotly/plotlyBundleSupport.test.ts`:

- Every Plotly block in every lesson uses only supported trace types and layout. A lesson that adds a `surface` trace or a `scene` fails `npm run check`.
- Negative controls: `surface`, every unsupported layout key, and `scene2` are flagged.
- Ground truth: the test loads the shipped bundle and checks that `Plotly.PlotSchema.get().traces` has exactly the allowlist. If a Plotly upgrade changes the bundle's trace set, the allowlist must change with it.

`perf-budget.json` limits the Plotly chunk (`web.chunks.plotly`), and `npm run bundle:report` fails when the chunk passes it. See [perf-budget.md](../../testing/perf-budget.md).

## Consequences

- **3D (`surface`, `scatter3d`, `mesh3d`), maps, polar, ternary and smith plots cannot be drawn.** The v4.9.22 Plotly Explore 3D surfaces need them. Bringing them back needs a new ADR that weighs the cost of a partial bundle with `gl3d` (or a lazy second Plotly chunk loaded only by sections that need 3D) against the T2 budget. Its PR updates the allowlist, the ground-truth test and `perf-budget.json`, with a log entry.
- `docs/migration/phase-2-plotly-explore-declarative-plan.md` keeps its scope, but any 3D step in it now depends on that new ADR.
- The type shim is `src/types/plotly-js-basic-dist-min.d.ts`.
