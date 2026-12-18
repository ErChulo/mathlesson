import { describe, expect, it } from 'vitest';
import { version } from '../../package.json';
import { deckFilename, exportPayload, parseImport, studentFilename } from './importExport';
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
describe('downloaded pages are named as v4.9.22 named them', () => {
  it('a student copy: the title and the version', () => {
    expect(studentFilename('Framework Demo')).toBe(`Framework_Demo.v${version}.html`);
    expect(studentFilename(' A/B: "test"? ')).toBe(`A_B_test_.v${version}.html`);
    expect(studentFilename('')).toBe(`MathLesson.v${version}.html`);
  });

  it('a slide deck: a short name ending in .reveal.html', () => {
    expect(deckFilename('Framework Demo!')).toBe('framework_demo.reveal.html');
    expect(deckFilename('')).toBe('mathlesson.reveal.html');
  });
});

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

// ADR-0039: the author's IAN components are lesson HTML, kept as written through a file.
describe('IAN components in an exported lesson (A1)', () => {
  it('come back from the file exactly as written', () => {
    const content = '<p>Due <act-annuity x="x" n="n" due></act-annuity>, and <act-math>\\Ax{\\termxn} $5</act-math>.</p>';
    const one: Lesson = { ...lesson('Annuities'), sections: [{ id: 's-1', label: '§1', content }] };
    const file = JSON.stringify(exportPayload(one, { key: 'user_ian', builtIn: false }));
    expect(parseImport(file, 'annuities.json').lesson.sections[0].content).toBe(content);
  });
});
