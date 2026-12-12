# ADR-0025: The lesson editor writes through the import path

Date: 2026-12-12. Status: accepted.

## Decision

The editor is a lazy panel. A saved lesson goes through the same normalizer as an import and into the same stored list, so the selector, export, removal and per-lesson progress need nothing new. The preview is the lesson player's own renderer, so it sanitizes as the player does.

The draft is stored as it is typed (`mlr_editor_draft`), so it survives another panel or a reload. Replacing a changed draft asks first.

Editing a built-in lesson makes a copy under a new key that names the original in `figuresFrom`, so its charts and tables still draw.

The section content is edited in a plain text area. v4.9.22 used CodeMirror; it is not added.

## What differs from v4.9.22

- A lesson keeps at least one section.
- There is no syntax highlighting.
- The insert toolbar, block editing and the other workflow tools are gates M8b and M8c.
