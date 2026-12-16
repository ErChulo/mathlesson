// Files made from the selected lesson: a student copy and a slide deck (app/student.ts).
import { useMemo, useRef, useState } from 'react';
import { DECK_DATA_ID, STUDENT_DATA_ID } from '../../app/student';
import { sectionSlides } from '../../deck/slides';
import { toolInventory } from '../../deck/toolInventory';
import { appDocument } from '../../export/appDocument';
import { buildStudentPage } from '../../export/studentPage';
import { deckWarnings, studentWarnings } from '../../export/warnings';
import { builtinLessons } from '../../lessons/builtin';
import { deckFilename, downloadFile, exportPayload, studentFilename } from '../../lessons/importExport';
import type { Lesson } from '../../lessons/types';

export function Exports({ lessonKey, lesson }: { lessonKey: string; lesson: Lesson }) {
  const [status, setStatus] = useState('');
  // The plan is always current; scanning opens it and says what was read (v4.9.22).
  const [scanned, setScanned] = useState('');
  const slidePlan = useRef<HTMLDetailsElement | null>(null);
  const [diagnostics, setDiagnostics] = useState<{ title: string; items: string[] } | null>(null);
  const plan = useMemo(() => lesson.sections.map((section) => ({ label: section.label, slides: sectionSlides(section.content) })), [lesson]);
  const tools = useMemo(() => toolInventory(lesson), [lesson]);
  const count = 1 + plan.reduce((sum, section) => sum + section.slides.length, 0) + (lesson.quiz.length ? 1 : 0) + (deckWarnings(lesson).length ? 1 : 0);

  async function download(name: string, dataId: string, filename: (title: string) => string) {
    setStatus('Preparing…');
    const deck = dataId === DECK_DATA_ID;
    setDiagnostics({ title: `${name} diagnostics`, items: deck ? deckWarnings(lesson) : studentWarnings(lesson) });
    try {
      const builtIn = Object.hasOwn(builtinLessons, lessonKey);
      const page = buildStudentPage(await appDocument(), exportPayload(lesson, { key: lessonKey, builtIn }), dataId);
      downloadFile(page, 'text/html', filename(lesson.title));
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
        <button data-tip="student-copy" type="button" onClick={() => void download('Student copy', STUDENT_DATA_ID, studentFilename)}>
          Download student copy
        </button>
      </div>

      <h2>Slide deck</h2>
      <p>
        One HTML file of {count} slides for presenting. Move with the arrow keys or by swiping; press F for full screen and Esc for an
        overview.
      </p>
      <div className="tool-actions">
        <button data-tip="slide-deck" type="button" onClick={() => void download('Slide deck', DECK_DATA_ID, deckFilename)}>
          Download slide deck
        </button>
      </div>
      <p role="status" aria-label="Export">
        {status}
      </p>
      {diagnostics ? (
        <section className="plan-card" aria-label={diagnostics.title}>
          <h3>{diagnostics.title}</h3>
          <ul>
            {(diagnostics.items.length ? diagnostics.items : ['No major layout risks detected.']).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <button data-tip="close-diagnostics" type="button" onClick={() => setDiagnostics(null)}>
            Close diagnostics
          </button>
        </section>
      ) : null}

      <details>
        <summary data-tip="lesson-tools">Tools in this lesson</summary>
        {tools.length ? (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Tool table">
            <table aria-label="Tools in this lesson">
              <thead>
                <tr>
                  <th>Tool</th>
                  <th>Blocks</th>
                  <th>On slides</th>
                  <th>On paper</th>
                </tr>
              </thead>
              <tbody>
                {tools.map((tool) => (
                  <tr key={tool.label}>
                    <th scope="row">{tool.label}</th>
                    <td>{tool.sections.map((one) => `${one.label} (${one.count})`).join(', ')}</td>
                    <td>{tool.slides}</td>
                    <td>{tool.print}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No special tool blocks detected in this lesson.</p>
        )}
      </details>

      <div className="tool-actions">
        <button
          data-tip="scan-slides"
          type="button"
          aria-label="Scan Active Lesson for slides"
          onClick={() => {
            slidePlan.current!.open = true;
            setScanned(`Scanned “${lesson.title}”: ${count} slides.`);
          }}
        >
          Scan Active Lesson
        </button>
      </div>
      <p role="status" aria-label="Slide scan">
        {scanned}
      </p>
      <details ref={slidePlan}>
        <summary data-tip="slide-plan">Slide plan by section</summary>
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
