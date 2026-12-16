// What v4.9.22 saved in this browser (ml_* keys) is copied into the app once. It is never changed.
import { describe, expect, it } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { readLegacyData, readLegacyStudentData } from './legacyData';

const stored = (entries: Record<string, unknown>) => {
  const storage = createMemoryStorage();
  Object.entries(entries).forEach(([key, value]) => storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)));
  return storage;
};
// The legacy app stored every value as JSON.
const legacy = (entries: Record<string, unknown>) =>
  stored(Object.fromEntries(Object.entries(entries).map(([key, value]) => [key, JSON.stringify(value)])));
const read = (storage: Storage, key: string) => JSON.parse(storage.getItem(key) ?? 'null');
const mine = { title: 'Mine', sections: [{ id: 'a', label: 'A', content: '<p>x</p>' }], quiz: [] };

describe('data saved by v4.9.22', () => {
  it('brings over the place, progress, notes, answers and score of a built-in lesson', () => {
    const storage = legacy({
      ml_lesson: 'bayes',
      ml_section_bayes: 'b1',
      ml_visited_bayes: ['b1', 'b2'],
      ml_done_bayes: ['b1'],
      ml_note_bayes_b1: 'my note',
      ml_mc_0_bayes: 2,
      ml_tf_1_bayes: 'false',
      ml_free_2_bayes: 'words',
      ml_score_bayes: { pct: 50 },
    });

    expect(readLegacyData(storage)).toBe(true);

    expect(read(storage, 'mlr_lesson')).toBe('bayes');
    expect(read(storage, 'mlr_section_bayes')).toBe('b1');
    expect(read(storage, 'mlr_visited_bayes')).toEqual(['b1', 'b2']);
    expect(read(storage, 'mlr_done_bayes')).toEqual(['b1']);
    expect(read(storage, 'mlr_notes_bayes')).toEqual({ b1: 'my note' });
    expect(read(storage, 'mlr_quiz_bayes')).toEqual({ answers: { 0: 2, 1: false, 2: 'words' }, submitted: true });
    expect(storage.getItem('ml_note_bayes_b1')).toBe('"my note"');
  });

  it('brings over imported lessons under new keys, with their data', () => {
    const storage = legacy({
      ml_user_index: [{ key: 'custom-1', title: 'Mine' }, { key: 'broken', title: 'Broken' }],
      'ml_user_lesson_custom-1': mine,
      ml_user_lesson_broken: { title: 'no sections' },
      ml_lesson: 'custom-1',
      'ml_done_custom-1': ['a'],
    });

    readLegacyData(storage);

    const [entry, ...others] = read(storage, 'mlr_imported');
    expect(others).toEqual([]);
    expect(entry.key).toMatch(/^user_/);
    expect(entry.lesson.title).toBe('Mine');
    expect(read(storage, 'mlr_lesson')).toBe(entry.key);
    expect(read(storage, `mlr_done_${entry.key}`)).toEqual(['a']);
  });

  it('keeps what was already written here, adding only what is missing', () => {
    const storage = legacy({ ml_lesson: 'bayes', ml_done_demo: ['s1'], ml_note_demo_s1: 'old', ml_note_demo_s2: 'other' });
    storage.setItem('mlr_lesson', '"demo"');
    storage.setItem('mlr_done_demo', '["s2"]');
    storage.setItem('mlr_notes_demo', '{"s1":"new"}');

    readLegacyData(storage);

    expect(read(storage, 'mlr_lesson')).toBe('demo');
    expect(read(storage, 'mlr_done_demo')).toEqual(['s2', 's1']);
    expect(read(storage, 'mlr_notes_demo')).toEqual({ s1: 'new', s2: 'other' });
  });

  it('reads once, so that what is cleared later stays cleared', () => {
    const storage = legacy({ ml_done_demo: ['s1'] });
    readLegacyData(storage);
    storage.removeItem('mlr_done_demo');

    expect(readLegacyData(storage)).toBe(false);
    expect(storage.getItem('mlr_done_demo')).toBeNull();
  });

  it('writes nothing when there is no old data, and asks for no redraw for damaged data', () => {
    const empty = createMemoryStorage();
    expect(readLegacyData(empty)).toBe(false);
    expect(empty.length).toBe(0);
    expect(readLegacyData(stored({ ml_done_demo: '{not json', ml_user_index: '7' }))).toBe(false);
  });

  it('brings the data of a student copy made by v4.9.22, found by the lesson title', () => {
    const prefix = 'ml_student_bayes_theorem_v4.9.16_';
    const storage = stored({
      [`${prefix}done`]: ['b1'],
      [`${prefix}note_b1`]: 'plain note',
      [`${prefix}quiz_mc`]: { 0: 1 },
      [`${prefix}quiz_free`]: { 1: 'words' },
      'ml_student_other_v4.9.16_done': ['zz'],
    });

    expect(readLegacyStudentData(storage, 'student_bayes', 'Bayes Theorem!')).toBe(true);

    expect(read(storage, 'mlr_done_student_bayes')).toEqual(['b1']);
    expect(read(storage, 'mlr_notes_student_bayes')).toEqual({ b1: 'plain note' });
    expect(read(storage, 'mlr_quiz_student_bayes')).toEqual({ answers: { 0: 1, 1: 'words' }, submitted: false });
  });
});
