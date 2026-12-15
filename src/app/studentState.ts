import { storageKeys } from './storageKeys';

/** v4.9.22's "Clear saved state": this copy's progress, notes and answers. */
export function clearStudentState(lessonKey: string) {
  const question = 'Clear all saved state for this exported lesson? This removes section progress, notes, quiz answers, score, and lesson-specific inputs.';
  if (!window.confirm(question)) return;
  const { section, visited, done, notes, quiz, passNotice } = storageKeys;
  try {
    [section, visited, done, notes, quiz, passNotice].forEach((key) => window.localStorage.removeItem(key(lessonKey)));
  } catch {
    // Storage is unavailable: there is nothing to delete.
  }
  window.history.replaceState(null, '', window.location.pathname);
  window.location.reload();
}
