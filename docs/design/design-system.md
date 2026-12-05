# Design System (Gate G5)

Gate G5 from `docs/audit/2026-12-04-software-audit.md`. The decisions are in [ADR-0016](../architecture/adr/adr-0016-design-tokens.md). This page is the working reference.

## Files

| File | Role |
| --- | --- |
| `src/styles/tokens.css` | Every design value: color, type, spacing, radius, shadow, motion, stacking, layout. Dark and light. |
| `src/styles/app.css` | Component CSS. Imports `tokens.css`. Uses `var(--…)` only. |
| `src/design/tokens.ts` | `readRendererPalette()`: the token values Plotly and Mermaid need, read from `<html>`. |
| `src/design/breakpoints.ts` | The mobile breakpoint (780px) for JS. `app.css` repeats it in `@media`; a test checks they are equal. |
| `tools/analysis/css-token-lint.mjs` | The lint (part of `npm run check`). |

## Tokens

### Primitive scales

| Scale | Values |
| --- | --- |
| Spacing | `--space-05` 0.125rem, `--space-1` 0.25rem, `--space-2` 0.5rem, `--space-3` 0.75rem, `--space-4` 1rem, `--space-5` 1.25rem, `--space-6` 1.5rem, `--space-7` 2rem, `--space-8` 3rem |
| Font size | `--font-size-xs` 0.75rem, `--font-size-sm` 0.875rem, `--font-size-md` 1rem, `--font-size-lg` 1.125rem, `--font-size-display` clamp(1.75rem, 1.2rem + 2vw, 2.75rem) |
| Radius | `--radius-sm` 0.75rem, `--radius-md` 1rem, `--radius-lg` 1.5rem, `--radius-pill` 999px |
| Motion | `--motion-duration-base` 180ms (0s with reduced motion), `--motion-duration-instant` 0s, `--motion-easing-standard` ease |
| Stacking | `--z-topbar` 10, `--z-backdrop` 15, `--z-sidebar` 20, `--z-menu` 40 |

Components use semantic tokens (`--space-inset`, `--font-size-label`, `--space-card`, …) that point at these. See `tokens.css` for the full list.

### Colors

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--color-bg` | `#0d1117` | `#f4f7fb` | Page background |
| `--color-surface` | `#161b22` | `#ffffff` | Sidebar, cards |
| `--color-surface-raised` | `#1f2937` | `#edf3fb` | Buttons, fields |
| `--color-surface-active` | `#2c4b5a` | `#e0f2fe` | Active navigation item, pressed toggle |
| `--color-surface-math`, `-diagram`, `-block`, `-media` | | | Renderer block backgrounds |
| `--color-border` | `#303846` | `#cfd9e8` | Borders, Plotly grid |
| `--color-border-accent`, `--color-border-warning` | | | Callout and chip borders |
| `--color-text` | `#e6edf3` | `#111827` | Body text, Plotly and Mermaid text |
| `--color-text-muted` | `#9ca3af` | `#5b6472` | Secondary text, Plotly axes |
| `--color-accent` | `#67e8f9` | `#0369a1` | Links, active state, logo |
| `--color-on-accent` | `#001018` | `#ffffff` | Text on accent |
| `--color-warning` | `#fbbf24` | `#92400e` | Status chip, diagnostics |
| `--color-focus-ring` | `#67e8f959` | `#0369a159` | Focus outline |
| `--color-backdrop` | `#0000008c` | `#0000008c` | Mobile drawer backdrop |

Rules: plain hex only (renderers parse these values), and the same names in both themes. The lint enforces both.

### Contrast (WCAG 2.x, computed from the token values)

| Text | On | Dark | Light |
| --- | --- | --- | --- |
| `--color-text` | `--color-bg` | 16.0:1 | 16.5:1 |
| `--color-text` | `--color-surface` | 14.6:1 | 17.7:1 |
| `--color-text` | `--color-surface-raised` | 12.4:1 | 15.9:1 |
| `--color-text-muted` | `--color-surface` | 6.8:1 | 6.0:1 |
| `--color-text-muted` | `--color-bg` | 7.5:1 | 5.6:1 |
| `--color-text-muted` | `--color-surface-raised` | 5.8:1 | 5.4:1 |
| `--color-accent` | `--color-surface` | 11.9:1 | 5.9:1 |
| `--color-accent` | `--color-surface-active` | 6.4:1 | 5.2:1 |
| `--color-warning` | `--color-bg` | 11.3:1 | 6.6:1 |
| `--color-on-accent` | `--color-accent` | 13.3:1 | 5.9:1 |

The browser check is `e2e/a11y.e2e.ts`: axe, with no `color-contrast` exception, in dark and light, on both targets, in the 4 Playwright projects.

## Using tokens

- New value: add a token to `tokens.css` (to both theme blocks for a color or shadow), then use `var(--…)`.
- Derived color: add a token with the computed hex value. Do not use `color-mix()`.
- Breakpoint: use `mobileMediaQuery` from `src/design/breakpoints.ts` in JS, and `@media (max-width: 780px)` in CSS.
- Renderer colors: take them from `context.palette`. Do not write a color in an adapter.

## Theme

- The theme is `data-theme` on `<html>`, set in a layout effect in `App.tsx`.
- Without a stored choice, it follows `prefers-color-scheme`, including live changes. The "Dark theme" toggle stores an explicit choice, which then wins (U6).
- Plotly and Mermaid re-render with the new palette when the theme changes.

## Motion

- `prefers-reduced-motion: reduce` sets `--motion-duration-base` to 0s, and a global rule sets transition and animation durations to 0s and iteration count to 1 for every element, including renderer output.
- e2e: the mobile drawer's computed `transition-duration` is 0s with reduced motion, and above 0 without it (`e2e/ui.e2e.ts`).

## Controls

- Toggles use `aria-pressed` and keep a fixed name: "Dark theme", "Wide content". The sidebar mode is a `role="group"` labeled "Sidebar" with three toggles (Expanded, Collapsed, Hidden). There is no arrow-key navigation, so the group does not claim `toolbar` or `radiogroup` (U7).
- The pressed state shows by background, border, color and weight, not by color alone.

## Mobile (at most 780px)

- Header is one row: menu button, breadcrumb, theme toggle. The status chip, eyebrow and layout controls are hidden there, because they have no effect on mobile (U4).
- Drawer (U5): opening it moves focus to the lesson select. Tab and Shift+Tab wrap inside it. Focus that lands outside is pulled back. Escape, the backdrop or a choice closes it and returns focus to the menu button. The header and main are `inert` while it is open, and the closed drawer is `inert` and `visibility: hidden`. Wrap and return do not depend on `inert`, which Safari before 15.5 ignores; `src/app/shell.test.tsx` proves them with `inert` removed.

## Out of scope for G5

Components (Button, Toggle, Select, Drawer, Card, Callout) are deferred. The reason is in the audit's G5 status.
