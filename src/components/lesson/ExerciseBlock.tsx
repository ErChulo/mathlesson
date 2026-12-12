import { useEffect, useRef, useState } from 'react';
import { mobileMediaQuery } from '../../design/breakpoints';
import { readRendererPalette } from '../../design/tokens';
import type { QuizQuestion } from '../../lessons/types';
import { gradeExercise } from '../../quiz/grade';
import type { AdapterDiagnostic, RendererContext } from '../../renderers/core/types';
import { mathliveAdapter, type MathLiveInstance, type MathLiveSource } from '../../renderers/mathlive/mathliveAdapter';

type ExerciseBlockProps = {
  exercise: QuizQuestion;
  sourceId: string;
  lessonId: string;
  sectionId: string;
  adapter?: typeof mathliveAdapter;
};

const TEXT_TYPES = /^(text|regex|word|string|free|free-response)$/i;

export function ExerciseBlock({ exercise, sourceId, lessonId, sectionId, adapter = mathliveAdapter }: ExerciseBlockProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLParagraphElement | null>(null);
  const instanceRef = useRef<MathLiveInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<'empty' | 'correct' | 'wrong' | null>(null);
  const kind: MathLiveSource['kind'] = TEXT_TYPES.test(String(exercise.type ?? '')) ? 'text' : 'math';
  const hint = String(exercise.hint ?? '');
  const showHint = Boolean(hint) && attempts >= 2 && result === 'wrong';

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let cancelled = false;
    const context = createContext({
      lessonId,
      sectionId,
      sourceId,
      container,
      reportDiagnostic: (diagnostic) => {
        if (!cancelled) setNotice(diagnostic.message);
      },
    });
    void adapter.mount({ source: { sourceId, label: 'Your answer', kind }, container, context }).then((instance) => {
      if (cancelled) {
        adapter.unmount({ instance, container, context });
        return;
      }
      instanceRef.current = instance;
      setReady(true);
    });
    return () => {
      cancelled = true;
      if (instanceRef.current) adapter.unmount({ instance: instanceRef.current, container, context });
      instanceRef.current = null;
    };
  }, [adapter, kind, lessonId, sectionId, sourceId]);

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
    wrong: showHint ? '✗ Not quite. See hint below.' : '✗ Not quite — try again.',
  };

  return (
    <div className="exercise-answer">
      <div className="exercise-row">
        <div ref={containerRef} className="answer-host" />
        <button type="button" onClick={check} disabled={!ready || result === 'correct'}>
          Check
        </button>
      </div>
      {notice ? <p className="renderer-diagnostic">{notice}</p> : null}
      <p role="status" className={`exercise-result ${result ?? ''}`}>
        {result ? message[result] : ''}
      </p>
      {showHint ? (
        <p ref={hintRef} className="exercise-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function createContext({
  lessonId,
  sectionId,
  sourceId,
  container,
  reportDiagnostic,
}: {
  lessonId: string;
  sectionId: string;
  sourceId: string;
  container: HTMLElement;
  reportDiagnostic: (diagnostic: AdapterDiagnostic) => void;
}): RendererContext {
  return {
    lessonId,
    sectionId,
    blockId: sourceId,
    rendererId: mathliveAdapter.id,
    phase: 'app',
    theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
    reducedMotion: document.documentElement.dataset.motion === 'reduced',
    palette: readRendererPalette(),
    isMobile: window.matchMedia?.(mobileMediaQuery).matches ?? false,
    isVisible: true,
    containerSize: { width: container.clientWidth, height: container.clientHeight },
    reportDiagnostic,
    scheduleAfterVisible: (callback) => callback(),
  };
}
