# ADR-0016: Design Tokens

Status: Accepted

Date: 2026-12-04

Decided by: repository owner (gate G5, `docs/audit/2026-12-04-software-audit.md` section 6).

## Context

Gate G5 requires "all screens use tokens only". Before G5, `src/styles/app.css` had 11 color variables and hard-coded spacing, type, radius, shadow and motion values. Plotly kept its own copy of the theme colors (`plotlyAdapter.ts`). The page background was a gradient, so axe could not compute text contrast (`e2e/a11y.e2e.ts` had a `color-contrast` exception). The theme always started dark (U6).

## Decision

1. **One source: CSS custom properties in `src/styles/tokens.css`.** It holds color, type scale, spacing, radius, shadow, motion, stacking (`--z-*`) and layout sizes. `app.css` imports it. Every other `src/**/*.css` file is component CSS and uses `var(--…)` only.
2. **Two tiers.** Primitive scales (`--space-1` … `--space-8`, `--font-size-xs` … `--font-size-lg`) and semantic tokens that components use (`--space-inset`, `--font-size-label`, `--color-surface-card`). A semantic token points at a primitive, so changing the scale is one edit.
3. **Color tokens are plain hex** (`#rrggbb`, or `#rrggbbaa` for alpha). No `color-mix()`, `oklch()`, `hsl()`, named colors or `var()` references. Mermaid and Plotly read token values through `getComputedStyle` (`src/design/tokens.ts`) and must be able to parse them. Derived colors (for example the active navigation background) are their own tokens, with a precomputed value.
4. **Dark and light are two blocks.** `:root, :root[data-theme='dark']` and `:root[data-theme='light']` define the same `--color-*` and `--shadow-*` names. `light-dark()` was rejected: it needs Safari 17.5 or later, and an older classroom iPad would get no color at all.
5. **Renderers read tokens; they do not copy them.** `readRendererPalette()` reads text, muted, border, surface and font family from `<html>` and puts them in `RendererContext.palette`. A missing token throws.
6. **The default theme follows `prefers-color-scheme`** (U6). A stored theme is the user's explicit choice. Without one, the theme follows the OS, including live changes. Nothing is stored until the user toggles. There is no "back to system" control; clearing site data does that.
7. **Motion tokens become 0 under `prefers-reduced-motion: reduce`**, and a global rule sets transition and animation durations to 0 for third-party output.
8. **Solid surfaces.** The page, sidebar, header and cards use solid surface tokens, not gradients or translucency, so contrast is computable. All text pairs are at least 4.5:1 (table in `docs/design/design-system.md`).

## Enforcement

`tools/analysis/css-token-lint.mjs`, run by `npm run safety:guard` and so by `npm run check`:

- Component CSS fails on a hex color, a color function (including `color-mix()` and `light-dark()`), a named color, a custom property definition, a `var()` reference to a token that `tokens.css` does not define, or a literal value in a spacing, type, radius, shadow, motion or `z-index` property. Allowed literals: `0`, `100%`, keywords. `@media` breakpoints are exempt, because CSS cannot use `var()` there. The one breakpoint lives in `src/design/breakpoints.ts`, and `src/design/breakpoints.test.ts` checks that `app.css` uses the same value.
- `tokens.css` fails if a `--color-*` value is not plain hex, or if the dark and light blocks define different `--color-*` or `--shadow-*` names.

Tests: `src/security/safetyGuard.test.ts` ("design tokens"), `src/design/tokens.test.ts`, the palette tests for the Plotly and Mermaid adapters and blocks, and `e2e/renderers.e2e.ts` (Plotly text color equals the token in dark and light).

## Consequences

- A new color, size or duration starts in `tokens.css`. The lint rejects it anywhere else in CSS.
- Border widths (`1px`), layout sizes (`width`, `grid-template-columns`) and the media breakpoint are outside the lint's categories. Layout sizes are tokens by convention (`--layout-*`), not by rule.
- Inline `style={…}` in TSX is not linted. Production components have none.
- Components (Button, Toggle, Select, Drawer, Card, Callout) from the audit's G5 row are deferred; see the audit's G5 status.
