import { useRef, useState } from 'react';
import type { Lesson, QuizQuestion } from '../../lessons/types';
import { gradeQuiz, type Answer, type ItemResult, type ItemStatus } from '../../quiz/gradeQuiz';
import type { QuizState } from '../../quiz/quizState';
import { AnswerField } from '../lesson/AnswerField';
import { LessonContent } from '../lesson/LessonContent';
import { MathText } from './MathText';

type QuizPanelProps = {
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
// As v4.9.22 decides whether a stem is markup or text.
const RICH_STEM = /<\s*(div|section|article|figure|table|thead|tbody|tr|td|th|pre|svg|video|canvas|p|h[1-6]|ul|ol|li|blockquote|hr|span)\b/i;

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function stemHtml(question: QuizQuestion): string {
  const part = (html: unknown, plain: unknown) => {
    if (html !== undefined && html !== null) return String(html);
    const value = String(plain ?? '');
    const rich = Boolean(question.richStem || question.stemIsHTML) || RICH_STEM.test(value);
    return rich ? value : escape(value);
  };
  return [part(question.preambleHtml, question.preamble), part(question.stemHtml, question.stem)].filter(Boolean).join('\n');
}

export default function QuizPanel({ lessonId, lesson, state, onChange, theme, layoutKey }: QuizPanelProps) {
  const [attempt, setAttempt] = useState(0);
  const result = state.submitted ? gradeQuiz(lesson.quiz, state.answers) : null;
  const scoreRef = useRef<HTMLDivElement | null>(null);
  const questionsRef = useRef<HTMLDivElement | null>(null);

  const answer = (index: number, value: Answer) =>
    onChange((current) => (current.submitted ? current : { ...current, answers: { ...current.answers, [index]: value } }));

  return (
    <>
      <p className="panel-eyebrow">Quiz</p>
      <h1>{lesson.title} quiz</h1>
      {result ? (
        <div ref={scoreRef} role="status" aria-label="Quiz score" className="quiz-score">
          <strong>{result.pct}%</strong>
          <span>
            {result.correct}/{result.gradeable} auto-graded · {result.grade}
          </span>
          <button type="button" onClick={() => questionsRef.current?.firstElementChild?.scrollIntoView({ block: 'start' })}>
            Review answers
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
          />
        ))}
      </div>
      <div className="quiz-actions">
        {state.submitted ? (
          <button type="button" onClick={() => scoreRef.current?.scrollIntoView({ block: 'center' })}>
            Back to score
          </button>
        ) : null}
        {state.submitted ? null : (
          <button type="button" onClick={() => onChange((current) => ({ ...current, submitted: true }))}>
            Submit quiz
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onChange(() => ({ answers: {}, submitted: false }));
            setAttempt((current) => current + 1);
          }}
        >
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
}: {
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
  const options: Array<{ value: Answer; label: string }> =
    question.type === 'mc' && Array.isArray(question.options)
      ? question.options.map((option, i) => ({ value: i, label: String(option) }))
      : question.type === 'tf'
        ? [
            { value: true, label: 'True' },
            { value: false, label: 'False' },
          ]
        : [];

  return (
    <fieldset className={`question ${item?.status ?? ''}`}>
      <legend>
        Question {index + 1} of {total}
      </legend>
      <p className="question-type">{Object.hasOwn(TYPE_LABELS, question.type ?? '') ? TYPE_LABELS[question.type!] : 'Question'}</p>
      <LessonContent
        content={stemHtml(question)}
        figuresKey=""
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
        <AnswerField
          kind="math"
          lessonId={lessonId}
          sectionId="quiz"
          sourceId={id}
          initialValue={typeof value === 'string' ? value : ''}
          disabled={locked}
          onInput={onAnswer}
        />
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
              <MathText text={`Expected: \\(${String(question.answer ?? '')}\\)${question.hint ? ` — ${String(question.hint)}` : ''}`} />
            </p>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}
