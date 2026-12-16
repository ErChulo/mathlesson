import { useEffect, useRef, useState } from 'react';
import { storageKeys, storagePrefix } from '../../app/storageKeys';
import type { ImportedLesson } from '../../lessons/importedLessons';
import { readLegacyData } from '../../lessons/legacyData';
import { canStore, newLessonKey, removeLessonState } from '../../lessons/savedLessons';
import type { Lesson } from '../../lessons/types';

type LessonFilesProps = {
  lessonKey: string;
  lesson: Lesson;
  imported: ImportedLesson[];
  onChange: (imported: ImportedLesson[], show?: string) => void;
};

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
  // What v4.9.22 saved in this browser shows up here, once.
  useEffect(() => {
    if (readLegacyData(window.localStorage)) window.location.reload();
  }, []);
  const [report, setReport] = useState<{ summary: string; errors: string[] } | null>(null);
  const isImported = imported.some((entry) => entry.key === lessonKey);
  const tools = () => import('../../lessons/importExport');

  async function importSelected(files: File[]) {
    if (!files.length) return;
    const { added, duplicates, errors } = await (await tools()).importFiles(files, imported.map((entry) => entry.lesson));
    const entries = added.map((one) => ({ key: newLessonKey(), lesson: one }));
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
      <button data-tip="import" type="button" onClick={() => inputRef.current?.click()}>
        Import lesson
      </button>
      <button data-tip="export" type="button" onClick={() => void tools().then((t) => t.downloadLesson(lesson, { key: lessonKey, builtIn: !isImported }))}>
        Export lesson
      </button>
      {isImported ? (
        <button data-tip="remove-lesson" type="button" onClick={remove}>
          Remove lesson
        </button>
      ) : null}
      <button data-tip="clear-data" type="button" onClick={clearSavedData}>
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
