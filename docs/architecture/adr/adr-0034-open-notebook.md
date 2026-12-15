# ADR-0034: The interface is an open notebook

Status: Accepted

Date: 2026-12-14

## Context

The owner found the interface machine-made and asked for character. They chose from static mockups: an open notebook, with the lesson on the left page and the section's notes on a page that slides over it. Visual redesign is allowed (ADR-0013); behavior and keyboard contracts are kept.

## Decision

- **Colors:** a navy cover around grey-blue pages with an oxblood ribbon; a dark theme of the same. All values stay tokens (ADR-0016).
- **Type:** Alegreya for lesson and quiz text, Alegreya Sans for controls. The Latin woff2 files are kept in `src/styles/fonts/`, so the offline file needs no network. Both are OFL-1.1; `npm run notices:check` puts their notices in both builds, and a test checks each font file against its recorded SHA-256.
- **Notes page:** it lies over the lesson page. Dragging its edge covers or uncovers; covered content never reflows or shrinks. On narrow screens it is a sheet pulled up from the bottom.

It is applied in stages: colors and type, then the shell, the notes page, lesson content and the other screens.

## Consequences

Latin Extended letters that the files lack fall back to the system's fonts.

The fonts take most of the room that was left in the offline file's compressed budget: about 24 KB remain. No budget was raised.
