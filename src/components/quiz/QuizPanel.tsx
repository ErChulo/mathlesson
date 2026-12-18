import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { questionOptions, stemHtml } from '../../quiz/questionText';
import type { Lesson, QuizQuestion } from '../../lessons/types';
import { gradeQuiz, type Answer, type ItemResult, type ItemStatus } from '../../quiz/gradeQuiz';
import type { QuizState } from '../../quiz/quizState';
import { quizVerdict } from '../../quiz/verdict';
import { Seal } from '../delight/Seal';
import { ianFromMarkup } from '../../quiz/ian';
import { AnswerField } from '../lesson/AnswerField';
import { IanAnswerPreview } from '../lesson/IanAnswerPreview';
import { IanMarkup } from '../lesson/IanMarkup';
import { LessonContent } from '../lesson/LessonContent';
import { MathText } from './MathText';

type QuizPanelProps = {
  /** A student copy: Enter in a math answer submits, as in v4.9.22. */
  submitOnEnter?: boolean;
  lessonId: string;
  lesson: Lesson;
  state: QuizState;
  onChange: (update: (current: QuizState) => QuizState) => void;
  theme: 'light' | 'dark';
  layoutKey: string;
};

const TYPE_LABELS: Record<string, string> = { mc: 'Multiple choice', tf: 'True or false', math: 'Math input', free: 'Free response' };
const STATUS_LABELS: Record<ItemStatus, string> = {
  correct: 'Correct',
  incorrect: 'Incorrect',
  missing: 'No answer',
  recorded: 'Recorded',
  ungraded: 'Review',
};
export default function QuizPanel({ lessonId, lesson, state, onChange, theme, layoutKey, submitOnEnter }: QuizPanelProps) {
  const [attempt, setAttempt] = useState(0);
  // While the answers are reviewed the score stays in view as a bar, as in v4.9.22.
  const [reviewing, setReviewing] = useState(false);
  // The flourish is for the moment of submitting, not for coming back to a saved result.
  const [fresh, setFresh] = useState(false);
  const result = state.submitted ? gradeQuiz(lesson.quiz, state.answers) : null;
  const verdict = result ? quizVerdict(result) : null;
  // The ring fills from empty once, after the first paint, so that the fill can be seen.
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    if (!fresh) return undefined;
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, [fresh]);
  const shown = fresh && !filled ? 0 : (result?.pct ?? 0);
  const scoreRef = useRef<HTMLDivElement | null>(null);
  const questionsRef = useRef<HTMLDivElement | null>(null);

  const answer = (index: number, value: Answer) =>
    onChange((current) => (current.submitted ? current : { ...current, answers: { ...current.answers, [index]: value } }));

  const submit = () => {
    setFresh(true);
    setFilled(false);
    onChange((current) => ({ ...current, submitted: true }));
  };

  const reset = () => {
    onChange(() => ({ answers: {}, submitted: false }));
    setAttempt((current) => current + 1);
    setReviewing(false);
    setFresh(false);
  };

  return (
    <>
      <h1>{lesson.title} quiz</h1>
      {result ? (
        <div ref={scoreRef} role="status" aria-label="Quiz score" className={`quiz-score${reviewing ? ' compact' : ''}${fresh ? ' fresh' : ''}${verdict ? ` ${verdict.tier}` : ''}`}>
          <strong style={{ '--score-pct': `${shown}%` } as CSSProperties}>{result.pct}%</strong>
          <span>
            {reviewing
              ? `Saved score · ${result.correct} / ${result.gradeable} graded`
              : `${result.correct}/${result.gradeable} auto-graded · ${result.grade}`}
          </span>
          {verdict && !reviewing ? (
            <div className="quiz-verdict">
              {verdict.seal ? <Seal tier={verdict.tier as 'full' | 'excellent' | 'good'} /> : null}
              <div>
                <p className="quiz-headline">{verdict.headline}</p>
                <p>{verdict.line}</p>
              </div>
            </div>
          ) : null}
          {reviewing ? null : (
            <button
              data-tip="review-answers"
              type="button"
              onClick={() => {
                setReviewing(true);
                questionsRef.current?.firstElementChild?.scrollIntoView({ block: 'start' });
              }}
            >
              Review answers
            </button>
          )}
          <button data-tip="retake" type="button" onClick={reset}>
            Retake
          </button>
        </div>
      ) : null}
      <div ref={questionsRef}>
        {lesson.quiz.map((question, index) => (
          <Question
            key={`${attempt}:${index}`}
            question={question}
            index={index}
            total={lesson.quiz.length}
            value={state.answers[index]}
            item={result?.items[index]}
            onAnswer={(value) => answer(index, value)}
            lessonId={lessonId}
            theme={theme}
            layoutKey={layoutKey}
            tables={lesson.tables}
            plots={lesson.plots}
            onEnter={submitOnEnter ? submit : undefined}
          />
        ))}
      </div>
      <div className="quiz-actions">
        {state.submitted ? (
          <button
            data-tip="back-to-score"
            type="button"
            onClick={() => {
              setReviewing(false);
              scoreRef.current?.scrollIntoView({ block: 'center' });
            }}
          >
            Back to score
          </button>
        ) : null}
        {state.submitted ? null : (
          <button data-tip="submit" type="button" onClick={submit}>
            Submit quiz
          </button>
        )}
        <button data-tip="reset-quiz" type="button" onClick={reset}>
          Reset quiz
        </button>
      </div>
    </>
  );
}

function Question({
  question,
  index,
  total,
  value,
  item,
  onAnswer,
  lessonId,
  theme,
  layoutKey,
  tables,
  plots,
  onEnter,
}: {
  tables?: unknown;
  plots?: unknown;
  onEnter?: () => void;
  question: QuizQuestion;
  index: number;
  total: number;
  value: Answer | undefined;
  item: ItemResult | undefined;
  onAnswer: (value: Answer) => void;
  lessonId: string;
  theme: 'light' | 'dark';
  layoutKey: string;
}) {
  const id = `q-${lessonId}-${index}`;
  const locked = Boolean(item);
  const options = questionOptions(question);

  return (
    <fieldset className={`question ${item?.status ?? ''}`}>
      <legend>
        Question {index + 1} of {total}
      </legend>
      <p className="question-type">{Object.hasOwn(TYPE_LABELS, question.type ?? '') ? TYPE_LABELS[question.type!] : 'Question'}</p>
      <LessonContent
        content={stemHtml(question)}
        figuresKey=""
        tables={tables}
        plots={plots}
        lessonId={lessonId}
        sectionId={`quiz-${index}`}
        theme={theme}
        layoutKey={layoutKey}
      />
      {options.map((option) => (
        <label key={String(option.value)} className="question-option">
          <input type="radio" name={id} checked={value === option.value} disabled={locked} onChange={() => onAnswer(option.value)} />
          <MathText text={option.label} />
        </label>
      ))}
      {question.type === 'math' ? (
        <div
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || !onEnter) return;
            event.preventDefault();
            onEnter();
          }}
        >
          <AnswerField
            kind="math"
            notation={question.notation === 'ian' ? 'ian' : undefined}
            lessonId={lessonId}
            sectionId="quiz"
            sourceId={id}
            initialValue={typeof value === 'string' ? value : ''}
            disabled={locked}
            onInput={onAnswer}
          />
          {question.notation === 'ian' ? <IanAnswerPreview latex={typeof value === 'string' ? value : ''} /> : null}
        </div>
      ) : null}
      {question.type === 'free' ? (
        <textarea
          aria-label="Your response"
          className="section-notes"
          rows={4}
          disabled={locked}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onAnswer(event.target.value)}
        />
      ) : null}
      {item ? (
        <div className="question-result">
          <strong>{STATUS_LABELS[item.status]}</strong>
          <p>
            <MathText text={item.message} />
          </p>
          {question.type === 'math' && item.status === 'incorrect' ? (
            <p>
              {question.notation === 'ian' && ianFromMarkup(String(question.answer ?? '')) ? (
                <>
                  Expected: <IanMarkup html={String(question.answer)} />
                  {question.hint ? <MathText text={` — ${String(question.hint)}`} /> : null}
                </>
              ) : (
                <MathText text={`Expected: \\(${String(question.answer ?? '')}\\)${question.hint ? ` — ${String(question.hint)}` : ''}`} />
              )}
            </p>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}
