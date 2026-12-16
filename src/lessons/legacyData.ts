// Copies what v4.9.22 saved in this browser into the app's own keys, once (ADR-0036). The old keys
// are only read. Storage is shared with v4.9.22 only where the browser treats the two as one site.
import { legacyKeys } from '../app/legacyKeys';
import { storageKeys } from '../app/storageKeys';
import { emptyQuizState, isQuizState, type QuizState } from '../quiz/quizState';
import { templates } from './builtin';
import { isImportedList, type ImportedLesson } from './importedLessons';
import { normalizeLesson } from './normalizeLesson';

type Raw = Record<string, unknown>;
type Found = { visited: string[]; done: string[]; notes: Raw; answers: Raw; submitted: boolean };

const isObject = (value: unknown): value is Raw => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);

function parsed(storage: Storage, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

const keysOf = (storage: Storage) => Array.from({ length: storage.length }, (_, i) => storage.key(i)!);

/** Adds what was found to a lesson's state; what the app already has wins. True if anything changed. */
function merge(storage: Storage, lessonKey: string, found: Found): boolean {
  let changed = false;
  const write = (key: string, next: unknown, before: unknown) => {
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    storage.setItem(key, JSON.stringify(next));
    changed = true;
  };
  for (const [name, ids] of [[storageKeys.visited, found.visited], [storageKeys.done, found.done]] as const) {
    const before = strings(parsed(storage, name(lessonKey)));
    write(name(lessonKey), [...new Set([...before, ...ids])], before);
  }
  const notesKey = storageKeys.notes(lessonKey);
  const stored = parsed(storage, notesKey);
  const notes = isObject(stored) ? stored : {};
  const written = Object.fromEntries(Object.entries(notes).filter(([, text]) => text));
  const old = Object.fromEntries(Object.entries(found.notes).filter(([, text]) => typeof text === 'string' && text));
  write(notesKey, { ...old, ...written }, notes);

  const quizKey = storageKeys.quiz(lessonKey);
  const current = parsed(storage, quizKey);
  const quiz: QuizState = isQuizState(current) ? current : emptyQuizState;
  if (!Object.keys(quiz.answers).length && Object.keys(found.answers).length) {
    const next = { answers: found.answers, submitted: found.submitted };
    if (isQuizState(next)) write(quizKey, next, quiz);
  }
  return changed;
}

/** v4.9.22's imported and written lessons, added to the app's list. Old key to new key. */
function importLessons(storage: Storage): Map<string, string> {
  const keys = new Map<string, string>();
  const index = parsed(storage, legacyKeys.index);
  if (!Array.isArray(index)) return keys;
  const stored = parsed(storage, storageKeys.imported);
  const imported: ImportedLesson[] = isImportedList(stored) ? stored : [];
  index.forEach((entry: unknown, i) => {
    const old = isObject(entry) && typeof entry.key === 'string' ? entry.key : '';
    const raw = old && parsed(storage, legacyKeys.lesson(old));
    if (!raw) return;
    try {
      const one = { key: `user_v4_${i}_${old.replace(/[^A-Za-z0-9_-]/g, '')}`, lesson: normalizeLesson(raw, templates).lesson };
      if (!isImportedList([one])) return;
      if (!imported.some((other) => other.key === one.key)) imported.push(one);
      keys.set(old, one.key);
    } catch {
      // Not a lesson: leave it where it is.
    }
  });
  if (keys.size) storage.setItem(storageKeys.imported, JSON.stringify(imported));
  return keys;
}

/**
 * Runs `copy` the first time there is anything old to copy. With nothing old, nothing is written;
 * without a place to note that it ran, it does not run.
 */
function once(storage: Storage, copy: () => boolean): boolean {
  try {
    if (!keysOf(storage).some((key) => key.startsWith(legacyKeys.prefix)) || storage.getItem(legacyKeys.read)) return false;
    storage.setItem(legacyKeys.read, '1');
    return copy();
  } catch {
    return false;
  }
}

/** True if something was brought over, so the screen must be drawn again. */
export function readLegacyData(storage: Storage, builtIn = ['demo', 'bayes', 'annuity', 'calculus']): boolean {
  return once(storage, () => {
    const legacy = legacyKeys;
    // The pointers follow v4.9.22 only while nothing has been written here.
    const unused = !keysOf(storage).some((key) => {
      const value = storage.getItem(key);
      return [storageKeys.notes(''), storageKeys.done(''), storageKeys.quiz('')].some(
        (prefix) => key.startsWith(prefix) && value !== '[]' && value !== '{}' && value !== JSON.stringify(emptyQuizState),
      );
    });
    const imported = importLessons(storage);
    let changed = imported.size > 0;
    const lessons = new Map([...builtIn.map((key) => [key, key] as const), ...imported]);
    const names = keysOf(storage);

    for (const [old, key] of lessons) {
      const notePrefix = legacy.note(old, '');
      const answers: Raw = {};
      for (const name of names) {
        const answer = legacy.answer.exec(name);
        if (!answer || answer[3] !== old) continue;
        const value = parsed(storage, name);
        if (value === null || value === '') continue;
        answers[answer[2]!] = answer[1] === 'mc' ? Number(value) : answer[1] === 'tf' ? value === 'true' : String(value);
      }
      const found: Found = {
        visited: strings(parsed(storage, legacy.visited(old))),
        done: strings(parsed(storage, legacy.done(old))),
        notes: Object.fromEntries(
          names.filter((name) => name.startsWith(notePrefix)).map((name) => [name.slice(notePrefix.length), parsed(storage, name)]),
        ),
        answers,
        submitted: Boolean(parsed(storage, legacy.score(old))),
      };
      changed = merge(storage, key, found) || changed;
      const section = parsed(storage, legacy.section(old));
      if (unused && typeof section === 'string') storage.setItem(storageKeys.section(key), JSON.stringify(section));
    }

    const last = lessons.get(String(parsed(storage, legacy.current)));
    if (unused && last && changed) storage.setItem(storageKeys.lesson, JSON.stringify(last));
    return changed;
  });
}

/** The same for an exported student copy, whose keys v4.9.22 named after the lesson title. */
export function readLegacyStudentData(storage: Storage, lessonKey: string, title: string): boolean {
  return once(storage, () => {
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'lesson';
    const own = legacyKeys.student(slug);
    const entries = keysOf(storage).flatMap((key) => {
      const match = own.exec(key);
      return match ? [[match[1]!, key] as const] : [];
    });
    if (!entries.length) return false;
    const values = new Map(entries);
    const value = (name: string) => (values.has(name) ? parsed(storage, values.get(name)!) : null);
    const answers: Raw = {};
    for (const kind of ['quiz_mc', 'quiz_tf', 'quiz_math', 'quiz_free']) {
      const saved = value(kind);
      if (isObject(saved)) Object.assign(answers, saved);
    }
    return merge(storage, lessonKey, {
      visited: strings(value('visited')),
      done: strings(value('done')),
      // Notes were stored as plain text.
      notes: Object.fromEntries(entries.filter(([name]) => name.startsWith('note_')).map(([name, key]) => [name.slice(5), storage.getItem(key)])),
      answers,
      submitted: Boolean(value('quiz_score')),
    });
  });
}
