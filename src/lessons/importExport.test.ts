import { describe, expect, it } from 'vitest';
import { exportPayload } from './importExport';
import type { Lesson } from './types';

const lesson = (title: string): Lesson => ({
  schemaVersion: 'mathlesson.lesson.v1',
  title,
  audio: { src: '', label: 'Narration' },
  sections: [{ id: 's-1', label: '§1', content: `<p>${title}</p>` }],
  quiz: [],
});
const keyOf = (one: Lesson, key = '') => exportPayload(one, { key, builtIn: false }).lessonKey;

// A student copy keeps progress and answers under its lesson key, and copies opened from disk can
// share storage. An unsaved draft has no saved key.
describe('the lesson key of an export', () => {
  it('is different for two unsaved lessons, and the same for one lesson twice', () => {
    expect(keyOf(lesson('Limits'))).not.toBe(keyOf(lesson('Series')));
    expect(keyOf(lesson('Limits'))).toBe(keyOf(lesson('Limits')));
    expect(keyOf(lesson('Limits'))).toMatch(/^draft_[a-z0-9]+$/);
  });

  it('is the saved key when there is one', () => {
    expect(keyOf(lesson('Limits'), 'user_abc')).toBe('user_abc');
  });
});
