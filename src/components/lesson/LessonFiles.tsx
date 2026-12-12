import { useRef, useState } from 'react';
import { storageKeys, storagePrefix } from '../../app/storageKeys';
import type { ImportedLesson } from '../../lessons/importedLessons';
import type { Lesson } from '../../lessons/types';

type LessonFilesProps = {
  lessonKey: string;
  lesson: Lesson;
  imported: ImportedLesson[];
  onChange: (imported: ImportedLesson[], show?: string) => void;
};

const newKey = () => `user_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/** Whether the list fits in browser storage. The app writes it again as state; that write is silent. */
function canStore(imported: ImportedLesson[]): boolean {
  try {
    window.localStorage.setItem(storageKeys.imported, JSON.stringify(imported));
    return true;
  } catch {
    return false;
  }
}

function removeLessonState(key: string) {
  try {
    for (const name of [storageKeys.section, storageKeys.visited, storageKeys.done, storageKeys.notes, storageKeys.quiz]) {
      window.localStorage.removeItem(name(key));
    }
  } catch {
    // Storage is unavailable: there is nothing to remove.
  }
}

/** v4.9.22's "Clear all data": progress, notes, answers, imported lessons and preferences. */
function clearSavedData() {
  if (!window.confirm('Delete all saved data on this device: progress, notes, quiz answers, imported lessons and settings?')) return;
  try {
    Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i)!)
      .filter((key) => key.startsWith(storagePrefix))
      .forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Storage is unavailable: there is nothing to delete.
  }
  window.location.reload();
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export default function LessonFiles({ lessonKey, lesson, imported, onChange }: LessonFilesProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [report, setReport] = useState<{ summary: string; errors: string[] } | null>(null);
  const isImported = imported.some((entry) => entry.key === lessonKey);
  const tools = () => import('../../lessons/importExport');

  async function importSelected(files: File[]) {
    if (!files.length) return;
    const { added, duplicates, errors } = await (await tools()).importFiles(files, imported.map((entry) => entry.lesson));
    const entries = added.map((one) => ({ key: newKey(), lesson: one }));
    const next = [...imported, ...entries];
    const summary = [
      added.length ? `${added.length} imported` : '',
      duplicates ? `${plural(duplicates, 'duplicate')} skipped` : '',
      errors.length ? plural(errors.length, 'error') : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const stored = !entries.length || canStore(next);
    setReport({ summary: stored ? summary : `${summary} · could not be saved: browser storage is full`, errors });
    if (entries.length) onChange(next, entries[entries.length - 1].key);
  }

  function remove() {
    if (!window.confirm(`Remove "${lesson.title}" and its notes, progress and quiz answers?`)) return;
    removeLessonState(lessonKey);
    setReport(null);
    onChange(imported.filter((entry) => entry.key !== lessonKey));
  }

  return (
    <div className="lesson-files">
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        multiple
        hidden
        aria-label="Lesson files to import"
        onChange={(event) => {
          const input = event.currentTarget;
          void importSelected(Array.from(input.files ?? [])).finally(() => {
            input.value = '';
          });
        }}
      />
      <button type="button" onClick={() => inputRef.current?.click()}>
        Import lesson
      </button>
      <button type="button" onClick={() => void tools().then((t) => t.downloadLesson(lesson, { key: lessonKey, builtIn: !isImported }))}>
        Export lesson
      </button>
      {isImported ? (
        <button type="button" onClick={remove}>
          Remove lesson
        </button>
      ) : null}
      <button type="button" onClick={clearSavedData}>
        Clear saved data
      </button>
      <div role="status" aria-label="Import result" className="import-result">
        {report?.summary}
        {report?.errors.map((error) => (
          <p key={error}>{error}</p>
        ))}
      </div>
    </div>
  );
}
