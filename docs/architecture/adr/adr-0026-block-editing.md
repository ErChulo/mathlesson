# ADR-0026: Blocks are slices of the section's source

Date: 2026-12-12. Status: accepted.

## Decision

The editor's block view cuts a section's HTML into its top-level elements, comments and text runs as slices of the source string. The slices join back to the exact original, so editing one block changes nothing else. v4.9.22 had two block tools (the author workspace and the structured workbench), the second of which rebuilt section HTML from records; one lossless view replaces both.

The preview is the validation: it shows what the player would show, including its messages for blocks it cannot draw.

The insert menu offers the v4.9.22 toolbar's blocks, with forms for explorations and exercises. A form refuses a function the app would not draw.

The calculator and the statistics panel add results to the end of the section selected in the editor's stored draft.

## What differs from v4.9.22

- Arquero is not offered: its blocks are JavaScript, which lessons do not run (ADR-0010).
- Geometry inserts name one of the two built-in boards; there is no board code.
- Results go to the end of the selected section, not to the cursor.
- There are no per-type "Validate" buttons.
