# ADR-0022: Explorations read formulas, and draw their own 3D surface

Date: 2026-12-12. Status: accepted.

## Decision

- `data-fn` is translated from an arrow function into the math that the answer parser reads (ADR-0019) and parsed. It is never executed. Arithmetic, powers, the common `Math` functions and `p.name` parameters work. Anything else was shown as unavailable; since [ADR-0037](adr-0037-sandboxed-lesson-javascript.md) it is computed in a sandboxed frame.
- 2D explorations use the shipped Plotly bundle.
- 3D surfaces are SVG polygons painted back to front, rotated by dragging or with the arrow keys. No dependency is added.

## Alternatives

- Running `data-fn`, as v4.9.22 did: lesson files would run code (ADR-0010), and the content security policy blocks it.
- A Plotly build with 3D traces: megabytes more in the offline file (ADR-0017), and its WebGL path would need checking against the content security policy.

## What differs from v4.9.22

Amended 2026-12-15: the SVG drawing now has zoom, the values under the pointer, contour lines of equal height and numbered axes, still with no added dependency. A lesson formula that used other JavaScript no longer works.
