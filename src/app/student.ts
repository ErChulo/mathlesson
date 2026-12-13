// In a student copy (export/studentPage.ts) the page holds one lesson, and the app shows only that.
import type { Lesson } from '../lessons/types';

export const STUDENT_DATA_ID = 'ml-student-lesson';
/** A slide deck (deck/DeckPage.tsx) is chosen in main.tsx. */
export const DECK_DATA_ID = 'ml-deck-lesson';

/** The catalog of a student copy, or null in the app itself. Its own key keeps its progress apart. */
export function studentLessons(): Record<string, Lesson> | null {
  const text = document.getElementById(STUDENT_DATA_ID)?.textContent;
  if (!text) return null;
  const lesson = JSON.parse(text) as Lesson;
  return { [`student_${lesson.lessonKey}`]: lesson };
}
