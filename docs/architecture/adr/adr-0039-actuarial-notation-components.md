# ADR-0039: Actuarial Notation Components In Lessons

Status: Accepted

Date: 2026-12-18

Decided by: repository owner (requested the feature; the library is the owner's own, `ErChulo/webIAN-freebuff`).

This is a new feature, not v4.9.22 parity. The legacy file has no actuarial notation.

## Decision

- Lessons may use the owner's Web Components for International Actuarial Notation: the 16 `act-*` tags of the npm
  package `actuarial-symbols`, pinned to exactly `1.2.0`. `<act-math>` takes macro text (`\Ax{\termxn}`); the others take
  attributes (`<act-annuity x="x" n="n" due>`).
- They are lesson HTML, shown as written (ADR-0038). There is no schema field, slot or sanitizer for them, so lesson JSON,
  the student copy, the slide deck, print and quiz stems carry them unchanged.
- The library loads lazily, only when a section holds an `act-*` element (`src/renderers/actuarial/load.ts`), and printing
  waits for it, as it waits for KaTeX. It is a chunk of its own (50 KB, 18 KB gzip); the initial load is unchanged, and
  `bundle-budget.mjs` fails the build if the library reaches it.
- KaTeX ignores the tags, so `$` inside macro text is not read as math.
- Until the library defines a tag, its element is hidden, so raw macro text does not flash.

## License

The package is `MIT AND LPPL-1.3c`: its life-table script letters are a subset of Latin Modern Math under the GUST Font
License. LPPL-1.3c is not on the allowlist, so `tools/build/notices.mjs` accepts it for exactly `actuarial-symbols@1.2.0`
(`PACKAGE_EXCEPTIONS`), never for another version or package. The package's license, the LPPL text and the GUST font
license are recorded with their sha256 and reach both builds' third-party notices.

## Consequences

- A lesson that uses them shows nothing useful in v4.9.22. Export is one way.
- A KaTeX fraction, sum or exponent cannot hold one (the library says so); set the symbol beside the formula.
- The shadow-DOM styles use a constructed stylesheet, which the existing `style-src 'unsafe-inline'` allows, and the font is a
  `data:` URI, which `font-src` allows. The policy is unchanged. Proof: `e2e/actuarial.e2e.ts` (both targets, no violation).
- jsdom lacks `CSSStyleSheet.replaceSync`, which the library calls as it loads; `src/test/setup.ts` supplies a no-op.
  Browsers older than Safari 16.4 lack it too, so the library would fail to load there.
- Students typing actuarial notation in quiz answers (MathLive and the answer checker) is not part of this decision.

## Gates

A1 renders the components in lessons. A2 adds the editor's picker:

- The Insert bar offers "Actuarial symbol (IAN)" (the 15 elements of the library other than `act-math`, each with its own
  fields, and a live preview drawn by the library) and "Actuarial macro (IAN)" (a searchable list of the library's 48 macros,
  copied into `src/editor/actuarialMacros.ts`, and a free field). Only attributes named in `src/editor/actuarial.ts` are ever
  written, escaped, so a typed value cannot become a handler.
- A symbol is inserted inline at the author's cursor. The editor is CodeMirror, whose hidden textarea never reports the
  cursor, so "insert at the cursor" had been appending at the end of the section; it now reads the CodeMirror cursor.
- The library gives its elements no accessible name, so the picker writes `role="img"` and an `aria-label` that says the
  symbol in words (editable as "Spoken description"). For a macro it is optional, since a macro read aloud is backslashes.
- The Code Blocks tab lists, edits, duplicates and removes the components.
- The lesson prompt is v1.10 (pattern 12) and the Authoring guide lists the tags.
