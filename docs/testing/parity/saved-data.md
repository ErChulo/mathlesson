# Saved data, side by side (2026-12-18)

Tool: `node tools/parity/compare-apps.mjs storage`.

How the data moves: v4.9.22 saves under `ml_*` names. The new app saves under its own `mlr_*` names (so the two never
overwrite each other on one site) and reads the old `ml_*` keys once, copying them over (ADR-0036). So the new app's own
key names are not compared; what matters is that the old data comes back.

What was done in the old app: chose the Bayesian lesson, opened section 2, marked it done, wrote a two-line note,
opened section 3, answered three quiz questions (choice, true/false, free text), submitted, switched the theme. That
wrote 16 keys (`ml_lesson`, `ml_section_*`, `ml_visited_*`, `ml_done_*`, `ml_note_*`, `ml_mc_*`, `ml_tf_*`,
`ml_free_*`, `ml_score_*`, `ml_theme_v1`, `ml_advanced_nav_open`, `ml_ux_stats_*`).

Result: the new app, opened with exactly that data, shows the light theme, the Bayesian lesson, section 3 as the
current section, one section done, the note with both lines, and all three quiz answers.

Broken data: every one of those keys was filled with something wrong (text that is not JSON, the wrong kind of JSON,
`null`, an empty string, a control character, a 50-digit number, an unknown theme, a lesson that does not exist). The
new app opens on a lesson, with a known theme, and raises no error.

Covered by tests, not by this tool: lessons imported or written in the old editor (`ml_user_index`,
`ml_user_lesson_*`) in `src/lessons/legacyData.test.ts`, and the student copy's `ml_student_*` keys.
