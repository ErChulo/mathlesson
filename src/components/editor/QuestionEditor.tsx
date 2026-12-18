import { ACTUARIAL_SYMBOLS, actuarialHtml } from '../../editor/actuarial';
import { questionTypes, withType } from '../../editor/draft';
import type { QuizQuestion } from '../../lessons/types';
import { mcAnswerIndex, tfAnswer } from '../../quiz/grade';
import { ActuarialSymbolFields } from './ActuarialInsert';

const textOf = (value: unknown) => (value === undefined || value === null ? '' : String(value));

export function QuestionEditor({ question, onChange }: { question: QuizQuestion; onChange: (question: QuizQuestion) => void }) {
  const type = textOf(question.type) || 'mc';
  const set = (change: Record<string, unknown>) => onChange({ ...question, ...change });
  // An imported question may keep its stem as markup.
  const stem = question.stem === undefined && question.stemHtml !== undefined ? 'stemHtml' : 'stem';
  const options = Array.isArray(question.options) ? question.options.map(textOf) : [];
  const correct = mcAnswerIndex(question);

  return (
    <>
      <label>
        Question type
        <select className="answer-input" value={type} onChange={(event) => onChange(withType(question, event.target.value))}>
          {Object.entries({ ...questionTypes, ...(type in questionTypes ? {} : { [type]: type }) }).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Question
        <textarea className="section-notes" rows={3} value={textOf(question[stem])} onChange={(event) => set({ [stem]: event.target.value })} />
      </label>
      {type === 'mc' ? (
        <fieldset className="editor-options">
          <legend>Options, with the correct one marked</legend>
          {options.map((option, i) => (
            <div key={i} className="editor-option">
              <input type="radio" name="correct-option" aria-label={`Option ${i + 1} is correct`} checked={correct === i} onChange={() => set({ answer: i })} />
              <input
                className="answer-input"
                aria-label={`Option ${i + 1}`}
                value={option}
                onChange={(event) => set({ options: options.map((old, j) => (j === i ? event.target.value : old)), answer: correct ?? 0 })}
              />
            </div>
          ))}
          <div className="tool-actions">
            <button data-tip="add-option" type="button" onClick={() => set({ options: [...options, ''] })}>
              Add option
            </button>
            <button
              data-tip="remove-option"
              type="button"
              disabled={options.length <= 2}
              onClick={() => set({ options: options.slice(0, -1), answer: Math.min(correct ?? 0, options.length - 2) })}
            >
              Remove last option
            </button>
          </div>
        </fieldset>
      ) : null}
      {type === 'tf' ? (
        <label>
          Correct answer
          <select className="answer-input" value={String(tfAnswer(question) ?? true)} onChange={(event) => set({ answer: event.target.value === 'true' })}>
            <option value="true">True</option>
            <option value="false">False</option>
          </select>
        </label>
      ) : null}
      {type === 'math' ? (
        <label className="editor-check">
          <input
            type="checkbox"
            checked={question.notation === 'ian'}
            onChange={(event) => {
              // The answer is a symbol, not text: start from one, and drop it again when this is turned off.
              const { notation: _notation, ...plain } = question;
              onChange(event.target.checked ? { ...plain, notation: 'ian', answer: actuarialHtml(ACTUARIAL_SYMBOLS[0].tag, ACTUARIAL_SYMBOLS[0].sample) } : { ...plain, answer: '' });
            }}
          />
          Answer is actuarial notation
        </label>
      ) : null}
      {type === 'math' && question.notation === 'ian' ? (
        <ActuarialSymbolFields spoken={false} start={textOf(question.answer)} onHtml={(answer) => set({ answer })} />
      ) : null}
      {(type === 'math' && question.notation !== 'ian') || type === 'free' ? (
        <label>
          {type === 'math' ? 'Answer (LaTeX, compared as math)' : 'Accepted answer (leave empty to only record the response)'}
          <input
            className="answer-input"
            autoCapitalize="none"
            value={textOf(question.answer)}
            // A free question without an `answer` is recorded, not graded.
            onChange={(event) => set({ answer: type === 'free' && !event.target.value ? undefined : event.target.value })}
          />
        </label>
      ) : null}
      {type === 'math' ? (
        <>
          <label className="editor-check">
            <input type="checkbox" checked={Boolean(question.numeric)} onChange={(event) => set({ numeric: event.target.checked })} />
            Compare as a number
          </label>
          <label>
            Hint
            <input className="answer-input" value={textOf(question.hint)} onChange={(event) => set({ hint: event.target.value })} />
          </label>
        </>
      ) : null}
      <label>
        Feedback or model answer
        <textarea className="section-notes" rows={2} value={textOf(question.feedback)} onChange={(event) => set({ feedback: event.target.value })} />
      </label>
    </>
  );
}
