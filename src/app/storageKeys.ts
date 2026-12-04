// The only place for browser storage key names (enforced by tools/analysis/verify-safety-policy.mjs).
// mlr_ keeps the React shell apart from the legacy ml_* keys on a shared origin (audit E1).
export const storageKeys = {
  lesson: 'mlr_lesson',
  section: (lessonKey: string) => `mlr_section_${lessonKey}`,
  theme: 'mlr_theme_v1',
  layout: 'mlr_workspace_layout_v1',
  advancedNavOpen: 'mlr_advanced_nav_open',
} as const;
