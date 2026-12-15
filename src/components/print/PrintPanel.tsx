// Printing the selected lesson (v4.9.22 print/PDF planner). The print view draws every section on
// screen first, so charts and diagrams are finished before the browser's print dialog opens.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Lesson } from '../../lessons/types';
import { printPlan } from '../../print/printPlan';
import { LessonContent } from '../lesson/LessonContent';
import { Exports } from './Exports';

const PRESETS = {
  portrait: { label: 'Portrait', page: 'size: A4 portrait; margin: 0.8in 0.7in 0.85in' },
  landscape: { label: 'Landscape', page: 'size: A4 landscape; margin: 0.65in 0.6in 0.7in' },
  compact: { label: 'Compact', page: 'size: A4 portrait; margin: 0.58in 0.52in 0.64in' },
};
type Preset = keyof typeof PRESETS;

export type PrintPanelProps = {
  /** The top bar's Print button asked for the print view. */
  printAsked?: boolean;
  onPrintShown?: () => void;
  lessonKey: string; lesson: Lesson; figuresKey: string; theme: 'light' | 'dark';
};

/** Paper is light, and only the print view goes on it. */
function onPaper(on: boolean, theme: string) {
  document.documentElement.dataset.theme = on ? 'light' : theme;
  document.documentElement.classList.toggle('printing-lesson', on);
}

export default function PrintPanel({ lessonKey, lesson, figuresKey, theme, printAsked, onPrintShown }: PrintPanelProps) {
  const [preset, setPreset] = useState<Preset>('portrait');
  // The lesson being viewed; choosing another closes the view.
  const [viewOf, setViewOf] = useState<string | null>(null);
  const open = viewOf === lessonKey;
  const themeRef = useRef(theme);
  const plans = useMemo(() => printPlan(lesson.sections), [lesson]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);
  useEffect(() => {
    if (!printAsked) return;
    onPaper(true, themeRef.current);
    setViewOf(lessonKey);
    onPrintShown?.();
  }, [printAsked, lessonKey, onPrintShown]);
  useLayoutEffect(() => {
    if (!open) return undefined;
    onPaper(true, themeRef.current);
    return () => onPaper(false, themeRef.current);
  }, [open]);

  return (
    <>
      <div className="no-print">
        <h1>Print and Exports</h1>
        <h2>Print or save as PDF</h2>
        <p>
          {lesson.sections.length} sections, about {plans.reduce((sum, plan) => sum + plan.estimatedPages, 0)} pages.
        </p>
        <div className="tool-form">
          <label>
            Page
            <select className="answer-input" value={preset} onChange={(event) => setPreset(event.target.value as Preset)}>
              {Object.entries(PRESETS).map(([id, { label }]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="tool-actions">
            {open ? (
              <>
                <button data-tip="print-now" type="button" onClick={() => window.print()}>
                  Print
                </button>
                <button data-tip="close-print" type="button" onClick={() => setViewOf(null)}>
                  Close print view
                </button>
              </>
            ) : (
              <button
                data-tip="print-view"
                type="button"
                onClick={() => {
                  // Before the view draws: charts take their colors from the theme on <html>.
                  onPaper(true, theme);
                  setViewOf(lessonKey);
                }}
              >
                Prepare print view
              </button>
            )}
          </div>
        </div>
        {open ? <p>Scroll through the view below. When the charts and diagrams have appeared, choose Print.</p> : null}

        <details>
          <summary data-tip="print-advice">Print advice by section</summary>
          {plans.map((plan, i) => (
            <article key={i} className="plan-card">
              <h3>{plan.label}</h3>
              <p className="surface-scale">
                about {plan.estimatedPages} {plan.estimatedPages === 1 ? 'page' : 'pages'} · risk {plan.risk}
              </p>
              {plan.actions.length ? (
                <ul>
                  {plan.actions.map((action, j) => (
                    <li key={j}>
                      <strong>{action.token}</strong>: {action.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No change needed.</p>
              )}
            </article>
          ))}
        </details>

        <Exports lessonKey={lessonKey} lesson={lesson} />
      </div>

      {open ? (
        <section className={`print-view preset-${preset}`} aria-label="Print view">
          <style>{`@page { ${PRESETS[preset].page}; }`}</style>
          {lesson.sections.map((section) => (
            <div key={section.id} className="print-section">
              <LessonContent
                content={section.content}
                figuresKey={figuresKey}
                tables={lesson.tables} plots={lesson.plots}
                lessonId="print"
                sectionId={section.id}
                theme="light"
                layoutKey={preset}
              />
            </div>
          ))}
        </section>
      ) : null}
    </>
  );
}
