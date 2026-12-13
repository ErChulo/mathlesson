# ADR-0030: The slide deck uses reveal.js inside a copy of the app

Date: 2026-12-12. Status: accepted.

## Decision

"Download slide deck" writes one HTML file, made like a student copy (ADR-0029), that opens as a reveal.js 6.0.2 presentation of the lesson: a title slide, the sections, then one slide per question. reveal.js is bundled (MIT, lazy chunk); v4.9.22 loaded it and its renderers from a CDN, so its decks needed a connection. Slides draw with the same renderers and sanitizer as the player, each when first shown.

One function divides a section into slides, and the slide plan shows its result: breaks at `<!-- slide -->` and `<hr class="slide-break">`, long parts split between blocks, each visual on its own slide.

## What differs from v4.9.22

- A heading stays with the block it introduces instead of being left alone on a slide.
- One question per slide, not all questions on one.
- A slide that is too full scrolls; v4.9.22 first shrank its text.
- The slide is shaped like the screen (upright or sideways, chosen when opened).
- The planner lists the slides and marks automatic splits. It does not score risk or list tool blocks.
- No export diagnostics slide.

## Not tested

A deck on a real iPhone or a projector.
