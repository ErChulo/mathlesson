// The lesson editor's draft and its changes. Pure functions: the editor component holds the state.
import type { Lesson, LessonSection, QuizQuestion } from '../lessons/types';

/**
 * `key` is the saved lesson the draft belongs to; `saved` is what was last saved, for the change marker;
 * `section` is the selected one, which calculator and statistics inserts go to.
 */
export type Draft = { key: string | null; lesson: Lesson; saved: string; section?: number };

export const questionTypes: Record<string, string> = { mc: 'Multiple choice', tf: 'True or false', math: 'Math input', free: 'Free response' };

export const isDirty = (draft: Draft) => JSON.stringify(draft.lesson) !== draft.saved;

export function isDraft(value: unknown): value is Draft | null {
  if (value === null) return true;
  const draft = value as Partial<Draft>;
  const lesson = draft.lesson;
  return (
    typeof draft.saved === 'string' &&
    (draft.section === undefined || (Number.isInteger(draft.section) && draft.section >= 0)) &&
    (draft.key === null || typeof draft.key === 'string') &&
    typeof lesson?.title === 'string' &&
    typeof lesson.audio === 'object' &&
    Array.isArray(lesson.quiz) &&
    Array.isArray(lesson.sections) &&
    lesson.sections.length > 0 &&
    lesson.sections.every((section) => typeof section?.id === 'string' && typeof section.label === 'string' && typeof section.content === 'string')
  );
}

const draftFor = (key: string | null, lesson: Lesson): Draft => ({ key, lesson, saved: JSON.stringify(lesson) });

export function newSection(position: number): LessonSection {
  return {
    id: `s-${Math.random().toString(36).slice(2, 8)}`,
    label: `§${position}  New Section`,
    content: '<h1>New Section</h1>\n<p>Write your content here. Use \\( math \\) for inline and \\[ display \\] for block math.</p>',
  };
}

export function newDraft(): Draft {
  return draftFor(null, {
    schemaVersion: 'mathlesson.lesson.v1',
    title: '',
    audio: { src: '', label: 'Narration' },
    sections: [newSection(1)],
    quiz: [],
  });
}

export function draftOf(key: string | null, lesson: Lesson): Draft {
  return draftFor(key, JSON.parse(JSON.stringify(lesson)) as Lesson);
}

/** The item at `index` moved one place; unchanged at either end. */
export function moved<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

export const without = <T>(list: T[], index: number) => list.filter((_, i) => i !== index);

export const replaced = <T>(list: T[], index: number, item: T) => list.map((old, i) => (i === index ? item : old));

export function newQuestion(): QuizQuestion {
  return { type: 'mc', stem: '', options: ['', '', '', ''], answer: 0, feedback: '' };
}

/** Each type keeps its answer in its own shape, so a change of type starts the answer again. */
export function withType(question: QuizQuestion, type: string): QuizQuestion {
  if (type === 'mc') return { ...question, type, options: Array.isArray(question.options) ? question.options : ['', '', '', ''], answer: 0 };
  return { ...question, type, answer: type === 'tf' ? true : '' };
}
