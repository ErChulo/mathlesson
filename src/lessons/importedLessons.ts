// Imported lessons as they are stored. Kept small: it is part of the initial load.
import type { Lesson } from './types';

export type ImportedLesson = { key: string; lesson: Lesson };

/** Keys also name the lesson's state in storage, so they are generated, never taken from a file. */
const KEY = /^user_[A-Za-z0-9_-]+$/;

const isText = (value: unknown) => typeof value === 'string';

export function isImportedList(value: unknown): value is ImportedLesson[] {
  return (
    Array.isArray(value) &&
    value.every((entry: Partial<ImportedLesson> | null) => {
      const lesson = entry?.lesson;
      return (
        KEY.test(entry?.key ?? '') &&
        isText(lesson?.title) &&
        Array.isArray(lesson?.quiz) &&
        Array.isArray(lesson?.sections) &&
        lesson.sections.length > 0 &&
        lesson.sections.every((section) => isText(section?.id) && isText(section?.label) && isText(section?.content))
      );
    })
  );
}
