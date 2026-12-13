// Files made from the selected lesson: a student copy and a slide deck (app/student.ts).
import { useMemo, useState } from 'react';
import { DECK_DATA_ID, STUDENT_DATA_ID } from '../../app/student';
import { sectionSlides } from '../../deck/slides';
import { appDocument } from '../../export/appDocument';
import { buildStudentPage } from '../../export/studentPage';
import { builtinLessons } from '../../lessons/builtin';
import { downloadFile, exportPayload, filenameStem } from '../../lessons/importExport';
import type { Lesson } from '../../lessons/types';

export function Exports({ lessonKey, lesson }: { lessonKey: string; lesson: Lesson }) {
  const [status, setStatus] = useState('');
  const plan = useMemo(() => lesson.sections.map((section) => ({ label: section.label, slides: sectionSlides(section.content) })), [lesson]);
  const count = 1 + plan.reduce((sum, section) => sum + section.slides.length, 0) + lesson.quiz.length;

  async function download(name: string, dataId: string, suffix: string) {
    setStatus('Preparing…');
    try {
      const builtIn = Object.hasOwn(builtinLessons, lessonKey);
      const page = buildStudentPage(await appDocument(), exportPayload(lesson, { key: lessonKey, builtIn }), dataId);
      downloadFile(page, 'text/html', `${filenameStem(lesson.title)}_${suffix}.html`);
      setStatus(`${name} downloaded.`);
    } catch (cause) {
      setStatus((cause as Error).message);
    }
  }

  return (
    <>
      <h2>Student copy</h2>
      <p>
        One HTML file with this lesson and its quiz, exercises and notes. It opens in a browser without a connection and has no authoring
        tools.
      </p>
      <div className="tool-actions">
        <button type="button" onClick={() => void download('Student copy', STUDENT_DATA_ID, 'student')}>
          Download student copy
        </button>
      </div>

      <h2>Slide deck</h2>
      <p>
        One HTML file of {count} slides for presenting. Move with the arrow keys or by swiping; press F for full screen and Esc for an
        overview.
      </p>
      <div className="tool-actions">
        <button type="button" onClick={() => void download('Slide deck', DECK_DATA_ID, 'slides')}>
          Download slide deck
        </button>
      </div>
      <p role="status" aria-label="Export">
        {status}
      </p>

      <details>
        <summary>Slide plan by section</summary>
        <p>
          To choose a break yourself, write <code>{'<!-- slide -->'}</code> in the section where the next slide should start.
        </p>
        {plan.map((section, i) => (
          <article key={i} className="plan-card">
            <h3>{section.label}</h3>
            <ol>
              {section.slides.map((slide, j) => (
                <li key={j}>
                  {slide.label}
                  {slide.automatic ? ' (split automatically)' : ''}
                </li>
              ))}
            </ol>
          </article>
        ))}
      </details>
    </>
  );
}
