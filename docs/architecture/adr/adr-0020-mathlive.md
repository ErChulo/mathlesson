# ADR-0020: MathLive for math input, loaded on demand

Date: 2026-12-12. Status: accepted.

## Decision

Bundle `mathlive` 0.111.4 (MIT) and load it through `import()` when a section has a math answer field. Do not ship its fonts or sounds: the fonts are KaTeX's, already shipped with KaTeX's stylesheet, and sounds are turned off.

The budget grows: a new `mathlive` lazy chunk (800 KiB, 222 KiB gzip), and the offline file from about 6246 KiB to 7063 KiB. The initial load of the web build does not include it, and the budget check now fails if it ever does.

## Alternatives

- A plain text field: no cost, but typing math on a phone is what v4.9.22 used MathLive for. It stays as the fallback when the chunk cannot load.
- MathLive from a CDN, as v4.9.22: the offline file must work with no network (ADR-0012).

## Not proven

The keyboard rules of v4.9.22 have unit tests and browser tests on Chromium and WebKit. Nothing has run on a real iPhone, so MathLive parity is not claimed (ADR-0013). Checklist: `docs/testing/manual-checklists/mathlesson-v4.9.22-parity.md`, ML-001 to ML-009.

## Known

The offline file logs `Can't use relative paths to specify assets location` to the console once. MathLive looks for its own script URL, which an inline script does not have. It needs that URL only for its fonts and sounds, which are both off.

## Phone keyboard (2026-12-12)

The keyboard was unusable on a phone: MathLive's fraction key is labelled "÷", its arrow and backspace icons were cut off under the app's `border-box` rule, and the answer field could end up behind the keyboard.

- A first tab of templates, with a fraction key drawn as a fraction, comes before the four v4.9.22 tabs.
- Phones get tighter key sizes and padding (`tokens.css`), and the icon keys lose their padding.
- The field being typed in is scrolled above the keyboard. Sideways, the floating Menu button is hidden meanwhile.
- v4.9.22's tip to turn the phone sideways is not carried over: the keyboard works upright.

Browser tests cover these at four phone sizes on Chromium and WebKit. They have not been checked on a real iPhone.

