import { useEffect, useRef, useState } from 'react';
import type { QuizQuestion } from '../../lessons/types';
import { encouragement } from '../../quiz/encouragement';
import { gradeExercise } from '../../quiz/grade';
import type { mathliveAdapter, MathLiveInstance, MathLiveSource } from '../../renderers/mathlive/mathliveAdapter';
import { AnswerField } from './AnswerField';
import { IanAnswerPreview } from './IanAnswerPreview';

type ExerciseBlockProps = {
  exercise: QuizQuestion;
  sourceId: string;
  lessonId: string;
  sectionId: string;
  adapter?: typeof mathliveAdapter;
};

const TEXT_TYPES = /^(text|regex|word|string|free|free-response)$/i;

export function ExerciseBlock({ exercise, sourceId, lessonId, sectionId, adapter }: ExerciseBlockProps) {
  const hintRef = useRef<HTMLParagraphElement | null>(null);
  const instanceRef = useRef<MathLiveInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<'empty' | 'correct' | 'wrong' | null>(null);
  const [typed, setTyped] = useState('');
  const kind: MathLiveSource['kind'] = TEXT_TYPES.test(String(exercise.type ?? '')) ? 'text' : 'math';
  // An answer in actuarial notation: its own keyboard tab, a preview of the symbol, graded as a symbol (ADR-0040).
  const notation = kind === 'math' && exercise.notation === 'ian' ? ('ian' as const) : undefined;
  const hint = String(exercise.hint ?? '');
  const hintDue = Boolean(hint) && attempts >= 2 && result === 'wrong';
  // Once the hint has appeared it stays, even after a right answer (as in v4.9.22).
  const [hintSeen, setHintSeen] = useState(false);
  if (hintDue && !hintSeen) setHintSeen(true);
  const showHint = hintDue || hintSeen;

  useEffect(() => {
    if (!showHint || !/[$\\]/.test(hint)) return;
    void import('../../renderers/katex/katexRuntime').then(({ typesetMath }) => {
      if (hintRef.current) typesetMath(hintRef.current);
    });
  }, [showHint, hint]);

  function check() {
    const instance = instanceRef.current;
    if (!instance) return;
    const values = instance.values();
    instance.dismiss();
    if (!values.length) {
      setResult('empty');
      return;
    }
    const correct = gradeExercise(values, exercise);
    setAttempts((count) => count + 1);
    setResult(correct ? 'correct' : 'wrong');
    if (correct) instance.lock();
  }

  const message = {
    empty: 'Enter an answer first.',
    correct: '✓ Correct!',
    wrong: hintDue ? '✗ Not quite. See hint below.' : '✗ Not quite — try again.',
  };

  return (
    <div className="exercise-answer">
      <div className="exercise-row">
        <AnswerField
          adapter={adapter}
          kind={kind}
          notation={notation}
          onInput={setTyped}
          lessonId={lessonId}
          sectionId={sectionId}
          sourceId={sourceId}
          onReady={(instance) => {
            instanceRef.current = instance;
            setReady(Boolean(instance));
          }}
        />
        <button data-tip="check" type="button" onClick={check} disabled={!ready || result === 'correct'}>
          Check
        </button>
      </div>
      {notation ? <IanAnswerPreview latex={typed} /> : null}
      <p role="status" className={`exercise-result ${result ?? ''}`}>
        {result ? message[result] : ''}
      </p>
      {result === 'wrong' ? (
        <p data-testid="encouragement" className="exercise-encouragement">
          {encouragement(attempts)}
        </p>
      ) : null}
      {showHint ? (
        <p ref={hintRef} className="exercise-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
