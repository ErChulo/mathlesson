// Apart from storageKeys.ts so that they are not part of the first load.
/** v4.9.22's keys, only ever read (src/lessons/legacyData.ts, ADR-0036), and the note that they were. */
export const legacyKeys = {
  /** Not under the prefix: clearing saved data must not bring the old data back. */
  read: 'mlr-v4-data-read',
  prefix: 'ml_',
  current: 'ml_lesson',
  index: 'ml_user_index',
  lesson: (key: string) => `ml_user_lesson_${key}`,
  section: (key: string) => `ml_section_${key}`,
  visited: (key: string) => `ml_visited_${key}`,
  done: (key: string) => `ml_done_${key}`,
  score: (key: string) => `ml_score_${key}`,
  note: (key: string, section: string) => `ml_note_${key}_${section}`,
  answer: /^ml_(mc|tf|free)_(\d+)_(.+)$/,
  student: (slug: string) => new RegExp(`^ml_student_${slug}_v[\\d.]+_(.+)$`),
};
