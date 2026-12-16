// Writing the list of the user's own lessons, for import, the editor and removal.
import { storageKeys } from '../app/storageKeys';
import type { ImportedLesson } from './importedLessons';

export const newLessonKey = () => `user_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/** Whether the list fits in browser storage. The app writes it again as state; that write is silent. */
export function canStore(imported: ImportedLesson[]): boolean {
  try {
    window.localStorage.setItem(storageKeys.imported, JSON.stringify(imported));
    return true;
  } catch {
    return false;
  }
}

export function removeLessonState(key: string) {
  try {
    for (const name of [storageKeys.section, storageKeys.visited, storageKeys.done, storageKeys.notes, storageKeys.quiz, storageKeys.stressNotes]) {
      window.localStorage.removeItem(name(key));
    }
  } catch {
    // Storage is unavailable: there is nothing to remove.
  }
}
