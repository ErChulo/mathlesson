// The lesson editor (v4.9.22 panel-editor). The draft is stored as it is typed; saving goes through
// the same normalizer as import, into the same list of the user's lessons.
import { useEffect, useState } from 'react';
import { storageKeys } from '../../app/storageKeys';
import { usePersistentJsonState } from '../../hooks/usePersistentState';
import { draftOf, isDirty, isDraft, moved, newDraft, newQuestion, newSection, replaced, without, type Draft } from '../../editor/draft';
import type { ImportedLesson } from '../../lessons/importedLessons';
import { downloadLesson, parseImport } from '../../lessons/importExport';
import { canStore, newLessonKey, removeLessonState } from '../../lessons/savedLessons';
import type { Lesson, LessonSection } from '../../lessons/types';
import { LessonContent } from '../lesson/LessonContent';
import { Exports } from '../print/Exports';
import { CodeBlocks } from './CodeBlocks';
import { QuestionEditor } from './QuestionEditor';
import { SectionContent } from './SectionContent';

export type EditorProps = {
  lessonKey: string;
  lesson: Lesson;
  figuresKey: string;
  imported: ImportedLesson[];
  onImportedChange: (imported: ImportedLesson[]) => void;
  /** Selects a lesson and one of its panels. */
  onShow: (lessonKey: string, panelId: string) => void;
  theme: 'light' | 'dark';
  layoutKey: string;
};

/** Typing is not rendered at once: a section can hold charts and diagrams. */
function useSettled<T>(value: T, delay = 250): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

export default function LessonEditor({ lessonKey, lesson, figuresKey, imported, onImportedChange, onShow, theme, layoutKey }: EditorProps) {
  const [stored, setStored, storeNow] = usePersistentJsonState<Draft | null>(storageKeys.draft, null, isDraft);
  const [initial] = useState(newDraft);
  const draft = stored ?? initial;
  const [questionAt, setQuestion] = useState(0);
  const [status, setStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const sectionIndex = Math.min(draft.section ?? 0, draft.lesson.sections.length - 1);
  const questionIndex = Math.min(questionAt, draft.lesson.quiz.length - 1);
  const { sections, quiz, title, audio } = draft.lesson;
  const section = sections[sectionIndex];
  const question = quiz[questionIndex];
  const preview = useSettled(section.content);
  const dirty = isDirty(draft);

  // Escape closes the editor (v4.9.22), back to the section being edited. The draft is kept.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('.tooltip, dialog[open]')) return;
      const edited = lesson.sections.find((one) => one.id === section.id) ?? lesson.sections[0];
      onShow(lessonKey, edited.id);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lesson, lessonKey, onShow, section.id]);

  const setSection = (section: number) => setStored((current) => ({ ...(current ?? initial), section }));
  const change = (next: Partial<Lesson>) => {
    setStored((current) => {
      const base = current ?? initial;
      return { ...base, lesson: { ...base.lesson, ...next } };
    });
    setStatus('');
  };
  const changeSection = (next: Partial<LessonSection>) => change({ sections: replaced(sections, sectionIndex, { ...section, ...next }) });

  function open(next: Draft) {
    if (dirty && !window.confirm('Discard the unsaved changes in the editor?')) return;
    setStored(next);
    setQuestion(0);
    setStatus('');
  }

  /** The saved lesson's key, or nothing when it could not be saved. */
  function save(): { key: string; sectionId: string } | undefined {
    let checked: Lesson;
    try {
      checked = parseImport(JSON.stringify({ ...draft.lesson, title: title.trim() || 'Untitled' }), 'Lesson').lesson;
    } catch (cause) {
      setStatus((cause as Error).message);
      return undefined;
    }
    const key = draft.key ?? newLessonKey();
    const known = imported.some((entry) => entry.key === key);
    const next = known ? imported.map((entry) => (entry.key === key ? { key, lesson: checked } : entry)) : [...imported, { key, lesson: checked }];
    if (!canStore(next)) {
      setStatus('Could not save: browser storage is full.');
      return undefined;
    }
    onImportedChange(next);
    // At once: "Save and preview" leaves the editor before an effect could write it.
    storeNow(storageKeys.draft, { ...draftOf(key, checked), section: sectionIndex });
    setStatus('Saved.');
    return { key, sectionId: checked.sections[Math.min(sectionIndex, checked.sections.length - 1)].id };
  }

  function remove() {
    const key = draft.key;
    if (!key || !window.confirm(`Delete "${title || 'Untitled'}"? This cannot be undone.`)) return;
    removeLessonState(key);
    onImportedChange(imported.filter((entry) => entry.key !== key));
    storeNow(storageKeys.draft, newDraft());
    setStatus('Deleted.');
    // The deleted lesson was on screen: stay in the editor, on another lesson.
    if (key === lessonKey) onShow('', 'editor');
  }

  return (
    <>
      <h1>Lesson editor</h1>

      <div className="tool-form">
        <div className="tool-actions">
          <button data-tip="new-lesson" type="button" onClick={() => open(newDraft())}>
            New lesson
          </button>
          <button
            data-tip="edit-lesson"
            type="button"
            onClick={() => {
              const own = imported.some((entry) => entry.key === lessonKey);
              // A built-in lesson is copied; the copy names it, so its charts and tables still draw.
              open(draftOf(own ? lessonKey : null, own || !figuresKey ? lesson : { ...lesson, figuresFrom: figuresKey }));
            }}
          >
            {imported.some((entry) => entry.key === lessonKey) ? 'Edit this lesson' : 'Edit a copy of this lesson'}
          </button>
        </div>
        {imported.length ? (
          <label>
            Saved lessons
            <select
              className="answer-input"
              value={draft.key ?? ''}
              onChange={(event) => {
                const entry = imported.find((one) => one.key === event.target.value);
                if (entry) open(draftOf(entry.key, entry.lesson));
              }}
            >
              <option value="">Open a saved lesson…</option>
              {imported.map((entry) => (
                <option key={entry.key} value={entry.key}>
                  {entry.lesson.title}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <label>
          Lesson title
          <input className="answer-input" value={title} onChange={(event) => change({ title: event.target.value })} />
        </label>
        <div className="tool-actions">
          <button data-tip="save" type="button" onClick={save}>
            Save
          </button>
          <button
            data-tip="save-preview"
            type="button"
            onClick={() => {
              const done = save();
              if (done) onShow(done.key, done.sectionId);
            }}
          >
            Save and preview
          </button>
          <button data-tip="export-draft" type="button" onClick={() => downloadLesson(draft.lesson, { key: draft.key ?? '', builtIn: false })}>
            Export draft
          </button>
          <button data-tip="delete-lesson" type="button" onClick={remove} disabled={!draft.key}>
            Delete lesson
          </button>
        </div>
        <div className="tool-actions">
          <button data-tip="export-tools" type="button" aria-expanded={exporting} onClick={() => setExporting(!exporting)}>
            Export student copy or slides
          </button>
        </div>
        {exporting ? <Exports lessonKey={draft.key ?? ''} lesson={draft.lesson} /> : null}
        <p role="status" aria-label="Editor status">
          {status || (dirty ? 'Unsaved changes' : '')}
        </p>

        <h2>Sections</h2>
        <ol className="editor-list">
          {sections.map((one, i) => (
            <li key={one.id}>
              <button data-tip="pick-section" type="button" aria-pressed={i === sectionIndex} onClick={() => setSection(i)}>
                {one.label || `Section ${i + 1}`}
              </button>
            </li>
          ))}
        </ol>
        <div className="tool-actions">
          <button
            data-tip="add-section"
            type="button"
            onClick={() => {
              change({ sections: [...sections, newSection(sections.length + 1)] });
              setSection(sections.length);
            }}
          >
            Add section
          </button>
          <button
            data-tip="section-up"
            type="button"
            disabled={sectionIndex === 0}
            onClick={() => {
              change({ sections: moved(sections, sectionIndex, -1) });
              setSection(sectionIndex - 1);
            }}
          >
            Move section up
          </button>
          <button
            data-tip="section-down"
            type="button"
            disabled={sectionIndex === sections.length - 1}
            onClick={() => {
              change({ sections: moved(sections, sectionIndex, 1) });
              setSection(sectionIndex + 1);
            }}
          >
            Move section down
          </button>
          <button data-tip="delete-section" type="button" disabled={sections.length === 1} onClick={() => change({ sections: without(sections, sectionIndex) })}>
            Delete section
          </button>
        </div>
        <label>
          Section label
          <input className="answer-input" value={section.label} onChange={(event) => changeSection({ label: event.target.value })} />
        </label>
        <SectionContent key={section.id} content={section.content} onChange={(content) => changeSection({ content })} />
      </div>

      <CodeBlocks
        sections={sections}
        onChange={(at, content) => change({ sections: replaced(sections, at, { ...sections[at], content }) })}
      />
      <h2>Preview</h2>
      <section className="editor-preview" aria-label="Section preview" tabIndex={0}>
        <LessonContent
          key={section.id}
          content={preview}
          figuresKey={String(draft.lesson.figuresFrom ?? '')}
          tables={draft.lesson.tables} plots={draft.lesson.plots}
          lessonId="editor-preview"
          sectionId={section.id}
          theme={theme}
          layoutKey={layoutKey}
        />
      </section>

      <div className="tool-form">
        <h2>Quiz</h2>
        <ol className="editor-list">
          {quiz.map((one, i) => (
            <li key={i}>
              <button data-tip="pick-question" type="button" aria-pressed={i === questionIndex} onClick={() => setQuestion(i)}>
                Question {i + 1}
              </button>
            </li>
          ))}
        </ol>
        <div className="tool-actions">
          <button
            data-tip="add-question"
            type="button"
            onClick={() => {
              change({ quiz: [...quiz, newQuestion()] });
              setQuestion(quiz.length);
            }}
          >
            Add question
          </button>
          {question ? (
            <>
              <button
                data-tip="question-up"
                type="button"
                disabled={questionIndex === 0}
                onClick={() => {
                  change({ quiz: moved(quiz, questionIndex, -1) });
                  setQuestion(questionIndex - 1);
                }}
              >
                Move question up
              </button>
              <button
                data-tip="question-down"
                type="button"
                disabled={questionIndex === quiz.length - 1}
                onClick={() => {
                  change({ quiz: moved(quiz, questionIndex, 1) });
                  setQuestion(questionIndex + 1);
                }}
              >
                Move question down
              </button>
              <button data-tip="delete-question" type="button" onClick={() => change({ quiz: without(quiz, questionIndex) })}>
                Delete question
              </button>
            </>
          ) : null}
        </div>
        {question ? <QuestionEditor question={question} onChange={(next) => change({ quiz: replaced(quiz, questionIndex, next) })} /> : null}

        <h2>Narration</h2>
        <label>
          Audio file address (optional)
          <input className="answer-input" autoCapitalize="none" value={audio.src} onChange={(event) => change({ audio: { ...audio, src: event.target.value } })} />
        </label>
        <label>
          Audio label
          <input className="answer-input" value={audio.label} onChange={(event) => change({ audio: { ...audio, label: event.target.value } })} />
        </label>
      </div>
    </>
  );
}
