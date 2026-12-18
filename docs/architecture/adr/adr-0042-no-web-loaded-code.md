# ADR-0042: The App And Its Libraries Stay Bundled (No Web Loading Of Code)

Status: Accepted

Date: 2026-12-18

Decided by: repository owner ("keep web loading offline-only").

## Context

v4.9.22 loaded several libraries from CDNs. The parity directive (2026-12-17) left one question open: should a lesson
or the app be able to load code from the web? Allowing it would let a lesson pull any script into a page that, since
ADR-0038, runs lesson JavaScript with full access to the saved work.

## Decision

- **Scripts, stylesheets, fonts, plugins and `<base>` are never loaded from the web**, on either target. `script-src`,
  `style-src` and `font-src` name only `'self'` (web target) or the build's own hashes (offline file), plus the
  `'unsafe-eval'` and `'unsafe-inline'` that ADR-0015 and ADR-0038 already document. `default-src` is `'none'`.
- Every library the app needs is bundled (ADR-0012: "future dependencies must be bundleable"). A lesson that names a
  CDN script gets a console CSP error, and the app keeps working.
- What a lesson may still load from the web is unchanged (ADR-0038, ADR-0035): pictures, data (`connect-src`), narration
  media, pages in frames and form targets. These are data, not code that runs in the page.
- `src/security/cspPolicy.test.ts` fails if any code-loading directive gains a web source (proved by adding `https:` to
  `script-src`: red).

## Consequences

- A lesson from v4.9.22 that loads its own library from a CDN does not get it here. The owner accepted this; the
  libraries v4.9.22's own lessons used (Plotly, math.js, JSXGraph, KaTeX, Mermaid, Arquero) are bundled.
- A lesson can still send data out through the allowed directives, as noted in ADR-0038. This decision does not close
  that; it keeps it from widening to remote code.
