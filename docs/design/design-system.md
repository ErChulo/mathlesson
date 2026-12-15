# Design System (Gate G5)

Gate G5 from `docs/audit/2026-12-04-software-audit.md`. The decisions are in [ADR-0016](../architecture/adr/adr-0016-design-tokens.md); the look is [ADR-0034](../architecture/adr/adr-0034-open-notebook.md). This page is the working reference.

## Files

| File | Role |
| --- | --- |
| `src/styles/tokens.css` | Every design value: color, type, spacing, radius, shadow, motion, stacking, layout. Dark and light. |
| `src/styles/fonts/` | Alegreya (lesson text) and Alegreya Sans (controls), Latin woff2. Their licenses are in `tools/build/license-overrides/`. |
| `src/styles/app.css` | Component CSS. Imports `tokens.css`. Uses `var(--…)` only. |
| `src/design/tokens.ts` | `readRendererPalette()`: the token values Plotly and Mermaid need, read from `<html>`. |
| `src/design/breakpoints.ts` | The mobile breakpoint (780px) for JS. `app.css` repeats it in `@media`; a test checks they are equal. |
| `tools/analysis/css-token-lint.mjs` | The lint (part of `npm run check`). |

## Tokens

### Primitive scales

| Scale | Values |
| --- | --- |
| Spacing | `--space-05` 0.125rem, `--space-1` 0.25rem, `--space-2` 0.5rem, `--space-3` 0.75rem, `--space-4` 1rem, `--space-5` 1.25rem, `--space-6` 1.5rem, `--space-7` 2rem, `--space-8` 3rem |
| Font size | `--font-size-xs` 0.8125rem, `--font-size-sm` 0.9375rem, `--font-size-md` 1.0625rem, `--font-size-lg` 1.25rem, `--font-size-display` clamp(1.75rem, 1.2rem + 2vw, 2.75rem) |
| Radius | `--radius-sm` 0.25rem, `--radius-md` 0.25rem, `--radius-lg` 0.375rem, `--radius-pill` 999px |
| Motion | `--motion-duration-base` 180ms (0s with reduced motion), `--motion-duration-instant` 0s, `--motion-easing-standard` ease |
| Stacking | `--z-topbar` 10, `--z-backdrop` 15, `--z-sidebar` 20, `--z-menu` 40 |

Components use semantic tokens (`--space-inset`, `--font-size-label`, `--space-card`, …) that point at these. See `tokens.css` for the full list.

### Colors

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--color-bg` | `#1b2233` | `#d3d9dc` | Page background |
| `--color-surface` | `#273049` | `#e9edef` | Sidebar, cards |
| `--color-surface-raised` | `#273049` | `#e9edef` | Buttons, fields |
| `--color-surface-active` | `#333f5e` | `#f1f3f5` | Active navigation item, pressed toggle |
| `--color-surface-math`, `-diagram`, `-block`, `-media` | | | Renderer block backgrounds |
| `--color-border` | `#3f4a66` | `#8d9bab` | Borders, Plotly grid |
| `--color-border-accent` | | | Callout borders |
| `--color-text` | `#e3e7f1` | `#141c33` | Body text, Plotly and Mermaid text |
| `--color-text-muted` | `#a9b3c8` | `#38455e` | Secondary text, Plotly axes |
| `--color-accent` | `#f0a9b0` | `#8c2f39` | Links, active state, logo |
| `--color-on-accent` | `#200b10` | `#ffffff` | Text on accent |
| `--color-warning` | `#fbbf24` | `#7a3a08` | Diagnostics |
| `--color-focus-ring` | `#9cc4ff` | `#1148a0` | Focus outline |
| `--color-backdrop` | `#0000008c` | `#0000008c` | Mobile drawer backdrop |

Rules: plain hex only (renderers parse these values), and the same names in both themes. The lint enforces both.

### Contrast (WCAG 2.x, computed from the token values)

| Text | On | Dark | Light |
| --- | --- | --- | --- |
| `--color-text` | `--color-bg` | 12.8:1 | 11.8:1 |
| `--color-text` | `--color-surface` | 10.6:1 | 14.3:1 |
| `--color-text` | `--color-surface-raised` | 10.6:1 | 14.3:1 |
| `--color-text-muted` | `--color-surface` | 6.2:1 | 8.2:1 |
| `--color-text-muted` | `--color-bg` | 7.5:1 | 6.8:1 |
| `--color-text-muted` | `--color-surface-raised` | 6.2:1 | 8.2:1 |
| `--color-accent` | `--color-surface` | 6.9:1 | 6.9:1 |
| `--color-accent` | `--color-surface-active` | 5.5:1 | 7.3:1 |
| `--color-warning` | `--color-bg` | 9.5:1 | 6.0:1 |
| `--color-on-accent` | `--color-accent` | 9.9:1 | 8.1:1 |

The browser check is `e2e/a11y.e2e.ts`: axe, with no `color-contrast` exception, in dark and light, on both targets, in the 4 Playwright projects.

## Using tokens

- New value: add a token to `tokens.css` (to both theme blocks for a color or shadow), then use `var(--…)`.
- Derived color: add a token with the computed hex value. Do not use `color-mix()`.
- Breakpoint: use `mobileMediaQuery` from `src/design/breakpoints.ts` in JS, and `@media (max-width: 780px)` in CSS.
- Renderer colors: take them from `context.palette`. Do not write a color in an adapter.

## The cover and the page

The app is a navy cover (`--color-cover`) with the page set into it. The sidebar lies on the cover, which is dark in both themes, so `tokens.css` re-points the color names inside `.sidebar`; rules there need no colors of their own. Each section is a tab, and the open one takes the page's color and joins it.

## The notes page

`src/components/lesson/SectionNotes.tsx`. On a page at least 860px wide the notes lie over the right of the lesson (5 parts lesson to 4 notes), and dragging the divider covers or uncovers. Neither page is ever narrower than it starts, so covered content does not reflow; an uncovered page may use the room. A 56px strip with a button always remains. Narrower, the notes are a sheet pulled up from the bottom. The divider is a `role="separator"`: arrows move it, Home and End go to the ends, Enter or a double click restores it. Focus that lands on covered content moves it back. The position is stored with the layout.

## Lesson text

`.lesson-content` reads a step larger than the controls (`--font-size-lesson`). Subheadings are in the accent color. Definitions, theorems and other callouts have a heading and room around them, no box. Tables have horizontal rules only. Charts and diagrams keep their frames.

## Other screens

Panels have a title and no label above it: the header already names the screen. Quiz questions are set like the lesson's theorems, with an accent heading and no box. The contents page is a ruled list.

## Marks of success

Feedback is set like a teacher's pen: a tick drawn in ribbon-red ink, a few words, and a seal when the work is whole. It grows with the effort and the grade, and nothing moves for long or loops.

- **A correct inline answer:** the line rises in. A wrong one adds a line of encouragement (`src/quiz/encouragement.ts`), different for the first three tries.
- **A section marked done:** a tick draws itself in the button. The section that finishes the lesson also says "All N sections done. Well read."
- **A quiz result** (`src/quiz/verdict.ts`): the ring fills, with a headline and a line under it. 90% and up and 100% get a seal (`src/components/delight/Seal.tsx`), larger at each step; 100% also gets one ripple. Below 70% there is no seal, only encouragement and a pointer to review and retake.

The flourish plays only when the result is first shown, not on returning to a saved one. Durations are tokens and become 0 under `prefers-reduced-motion`; the words and the seal are still there. No sound, no confetti.

## Theme

- The theme is `data-theme` on `<html>`, set in a layout effect in `App.tsx`.
- Without a stored choice, it follows `prefers-color-scheme`, including live changes. The "Dark theme" toggle stores an explicit choice, which then wins (U6).
- Plotly and Mermaid re-render with the new palette when the theme changes.

## Motion

- `prefers-reduced-motion: reduce` sets `--motion-duration-base` to 0s, and a global rule sets transition and animation durations to 0s and iteration count to 1 for every element, including renderer output.
- e2e: the mobile drawer's computed `transition-duration` is 0s with reduced motion, and above 0 without it (`e2e/ui.e2e.ts`).

## Controls

- Toggles use `aria-pressed` and keep a fixed name: "Dark theme", "Wide content". Both layout controls sit behind the "View" button, a disclosure (`aria-expanded`), not a menu: it closes on Escape, on a press outside and when focus leaves, and stays open after a choice. The sidebar mode is a `role="group"` labeled "Sidebar" with three toggles (Expanded, Collapsed, Hidden). There is no arrow-key navigation, so the group does not claim `toolbar` or `radiogroup` (U7).
- The pressed state shows by background, border, color and weight, not by color alone.

## Mobile (at most 780px)

- Header is one row: menu button, breadcrumb, theme toggle. The View button is hidden there, because layout controls have no effect on mobile (U4).
- Drawer (U5): opening it moves focus to the lesson select. Tab and Shift+Tab wrap inside it. Focus that lands outside is pulled back. Escape, the backdrop or a choice closes it and returns focus to the menu button. The header and main are `inert` while it is open, and the closed drawer is `inert` and `visibility: hidden`. Wrap and return do not depend on `inert`, which Safari before 15.5 ignores; `src/app/shell.test.tsx` proves them with `inert` removed.

## Out of scope for G5

Components (Button, Toggle, Select, Drawer, Card, Callout) are deferred. The reason is in the audit's G5 status.

## Button tooltips

Every `button` and `summary` carries `data-tip="key"`; the words are in `src/components/tips/tips.ts`, loaded after the first paint. `Tooltips` shows them on hover and keyboard focus (WCAG 1.4.13: dismissible, hoverable, persistent). Say what happens, not the label again. A test fails on a button without one.

## Passing, in a student copy

The rule is `src/quiz/passing.ts`; everything shown is `src/components/student/Mastery.tsx`, mounted only in a student copy. The mastery page stamps its seal once, at the moment of passing; opened again it is still. No confetti, sound or loops.
