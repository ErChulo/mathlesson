// What a student copy says about passing: the rule beforehand, what is still to do, and the page
// that marks the moment the lesson is passed. The teacher's app has none of this.
import { useEffect, useRef, useState } from 'react';
import { storageKeys } from '../../app/storageKeys';
import { usePersistentJsonState } from '../../hooks/usePersistentState';
import type { Lesson } from '../../lessons/types';
import { passState, PASS_PCT } from '../../quiz/passing';
import type { QuizState } from '../../quiz/quizState';
import { Seal } from '../delight/Seal';

type MasteryProps = {
  /** "closing" is the line under the last section; "page" is everything else. */
  part: 'page' | 'closing';
  lessonKey: string;
  lesson: Lesson;
  done: string[];
  quiz: QuizState;
  /** The contents page and the quiz show how far the student is. */
  progress?: boolean;
};

const QUIZ_LEFT = 'All sections done. Pass the quiz to finish.';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

export default function Mastery(props: MasteryProps) {
  const state = passState(props.lesson, props.done, props.quiz);
  if (props.part === 'closing') {
    return !state.sectionsLeft.length && !state.quizPassed ? (
      <p role="status" className="pass-closing">
        {QUIZ_LEFT}
      </p>
    ) : null;
  }
  return <PassPage {...props} state={state} />;
}

function PassPage({ lessonKey, lesson, progress, state }: MasteryProps & { state: ReturnType<typeof passState> }) {
  const [seen, setSeen] = usePersistentJsonState(storageKeys.passNotice(lessonKey), false, isBoolean);
  // Open at the moment of passing, not when a passed lesson is opened again.
  const was = useRef(state.passed);
  const [shown, setShown] = useState<'fresh' | 'again' | null>(null);
  useEffect(() => {
    if (state.passed && !was.current) setShown('fresh');
    was.current = state.passed;
  }, [state.passed]);

  const { hasQuiz, pct, quizPassed, sectionsDone, sectionsTotal, sectionsLeft, passed } = state;
  const rule = hasQuiz
    ? `To pass this lesson, mark every section as done and score at least ${PASS_PCT}% on the quiz.`
    : 'To finish this lesson, mark every section as done.';
  return (
    // One box round it all: on two pages, each child of the content area is laid out as a page.
    <div className="pass-strip">
      {seen || passed || progress ? null : (
        <div className="pass-notice">
          <p>{rule}</p>
          <button data-tip="got-it" type="button" onClick={() => setSeen(true)}>
            Got it
          </button>
        </div>
      )}
      {progress ? (
        <div className="pass-progress" data-testid="pass-progress">
          {passed ? null : <p>{rule}</p>}
          <p>
            {`Sections ${sectionsDone} of ${sectionsTotal}`}
            {hasQuiz ? ` · ${quizPassed ? 'Quiz passed' : 'Quiz not yet passed'}` : ''}
          </p>
          {hasQuiz && quizPassed && sectionsLeft.length ? (
            <p>{`Passed the quiz. Mark these sections as done to finish: ${sectionsLeft.join(', ')}.`}</p>
          ) : null}
          {!quizPassed && !sectionsLeft.length ? <p>{QUIZ_LEFT}</p> : null}
          {passed ? (
            <button data-tip="view-result" type="button" onClick={() => setShown('again')}>
              View your result
            </button>
          ) : null}
        </div>
      ) : null}
      {shown && passed ? (
        <MasteryPage
          title={lesson.title}
          pct={pct}
          sections={`${sectionsDone} of ${sectionsTotal} sections`}
          fresh={shown === 'fresh'}
          onClose={() => setShown(null)}
        />
      ) : null}
    </div>
  );
}

function MasteryPage({ title, pct, sections, fresh, onClose }: { title: string; pct: number | null; sections: string; fresh: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const tier = pct === 100 ? 'full' : pct !== null && pct >= 90 ? 'excellent' : 'good';

  useEffect(() => {
    const element = dialog.current!;
    const before = document.activeElement;
    if (element.showModal) element.showModal();
    else element.setAttribute('open', '');
    // The page itself, so that no button is lit up over the moment.
    element.focus();
    element.scrollTop = 0;
    return () => {
      // What had focus may be gone (the quiz's Submit button is): then the lesson takes it.
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) before.focus();
      else document.getElementById('content')?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={`mastery ${tier}${fresh ? ' fresh' : ''}`}
      aria-labelledby="mastery-title"
      // Escape.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A click outside the page lands on the dialog itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="mastery-page">
        <Seal tier={tier} />
        <h2 id="mastery-title">{pct === null ? 'You’ve completed the lesson.' : 'You’ve mastered the material.'}</h2>
        <svg className="mastery-rule" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
          <path d="M3 8 C 50 3, 105 11, 197 4" pathLength="1" />
        </svg>
        <p className="mastery-lesson">{title}</p>
        {pct === null ? null : <p className="mastery-praise">{pct === 100 ? 'Full marks' : pct >= 90 ? 'Excellent work' : 'Well done'}</p>}
        <p className="mastery-score">{pct === null ? sections : `Quiz ${pct}% · ${sections}`}</p>
        <button data-tip="close-mastery" type="button" onClick={onClose}>
          Back to the lesson
        </button>
      </div>
    </dialog>
  );
}
