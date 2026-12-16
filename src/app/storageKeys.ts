// The only place for browser storage key names (enforced by tools/analysis/verify-safety-policy.mjs).
// mlr_ keeps the React shell apart from the legacy ml_* keys on a shared origin (audit E1).
/** Every key below starts with this, so all saved data can be found. */
export const storagePrefix = 'mlr_';

export const storageKeys = {
  lesson: 'mlr_lesson',
  section: (lessonKey: string) => `mlr_section_${lessonKey}`,
  visited: (lessonKey: string) => `mlr_visited_${lessonKey}`,
  done: (lessonKey: string) => `mlr_done_${lessonKey}`,
  notes: (lessonKey: string) => `mlr_notes_${lessonKey}`,
  quiz: (lessonKey: string) => `mlr_quiz_${lessonKey}`,
  passNotice: (lessonKey: string) => `mlr_pass_notice_${lessonKey}`,
  stressNotes: (lessonKey: string) => `mlr_stress_notes_${lessonKey}`,
  rotateHint: 'mlr_rotate_hint',
  imported: 'mlr_imported',
  draft: 'mlr_editor_draft',
  theme: 'mlr_theme_v1',
  layout: 'mlr_workspace_layout_v1',
  advancedNavOpen: 'mlr_advanced_nav_open',
  stressLog: 'mlr_stress_log',
  uxStats: 'mlr_ux_stats',
  uxMode: 'mlr_ux_stats_mode',
} as const;
