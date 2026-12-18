import { useState } from 'react';
import { actuarialHtml, findSymbol, ACTUARIAL_SYMBOLS } from '../../editor/actuarial';
import { ActuarialMacroForm, ActuarialSymbolFields, ActuarialSymbolForm, type InsertOptions } from './ActuarialInsert';
import { exerciseHtml, explorationHtml, snippets, type ExerciseForm, type ExplorationForm } from '../../editor/snippets';

const plotDefaults: Omit<ExplorationForm, 'kind'> = {
  title: 'Sine wave',
  fn: '(x,p) => p.a * Math.sin(p.f * x)',
  params: 'a, Amplitude, 0, 3, 0.1, 1\nf, Frequency, 0.5, 5, 0.5, 1',
  xmin: -5,
  xmax: 5,
  xlabel: 'x',
  ylabel: 'y',
  height: 260,
};
const surfaceDefaults: Omit<ExplorationForm, 'kind'> = {
  title: 'Surface',
  fn: '(x,y,p) => p.a * Math.sin(x) * Math.cos(y)',
  params: 'a, Amplitude, 0, 3, 0.1, 1',
  xmin: -3,
  xmax: 3,
  ymin: -3,
  ymax: 3,
  height: 260,
};
const FORMS: Record<string, string> = {
  'explore-2d': '2D exploration',
  'explore-3d': '3D surface',
  exercise: 'Exercise with answer check',
  'ian-symbol': 'Actuarial symbol (IAN)',
  'ian-macro': 'Actuarial macro (IAN)',
};

export function InsertBar({ onInsert }: { onInsert: (html: string, options?: InsertOptions) => void }) {
  const [choice, setChoice] = useState(snippets[0].id);
  const [plot, setPlot] = useState(plotDefaults);
  const [exercise, setExercise] = useState<ExerciseForm>({ type: 'math', prompt: '', answer: '', hint: '' });
  const [problem, setProblem] = useState('');

  function choose(next: string) {
    setChoice(next);
    setProblem('');
    if (next === 'explore-2d') setPlot(plotDefaults);
    if (next === 'explore-3d') setPlot(surfaceDefaults);
  }

  function insert() {
    try {
      const snippet = snippets.find((one) => one.id === choice);
      if (snippet) onInsert(snippet.html);
      else if (choice === 'exercise') onInsert(exerciseHtml(exercise));
      else onInsert(explorationHtml({ ...plot, kind: choice === 'explore-3d' ? '3d' : '2d' }));
      setProblem('');
    } catch (cause) {
      setProblem((cause as Error).message);
    }
  }

  const number = (value: string, fallback: number) => (value === '' || Number.isNaN(Number(value)) ? fallback : Number(value));

  return (
    <div className="editor-insert">
      <label>
        Insert
        <select className="answer-input" value={choice} onChange={(event) => choose(event.target.value)}>
          {snippets.map((snippet) => (
            <option key={snippet.id} value={snippet.id}>
              {snippet.label}
            </option>
          ))}
          {Object.entries(FORMS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {choice === 'exercise' ? (
        <>
          <label>
            Exercise type
            <select className="answer-input" value={exercise.type} onChange={(event) => setExercise({ ...exercise, type: event.target.value as 'math' | 'free' })}>
              <option value="math">Math input</option>
              <option value="free">Text</option>
            </select>
          </label>
          <label>
            Prompt
            <input className="answer-input" value={exercise.prompt} onChange={(event) => setExercise({ ...exercise, prompt: event.target.value })} />
          </label>
          {exercise.type === 'math' ? (
            <label className="editor-check">
              <input
                type="checkbox"
                checked={exercise.notation === 'ian'}
                onChange={(event) =>
                  setExercise(
                    event.target.checked
                      ? { ...exercise, notation: 'ian', answer: actuarialHtml(ACTUARIAL_SYMBOLS[0].tag, findSymbol(ACTUARIAL_SYMBOLS[0].tag)!.sample) }
                      : { ...exercise, notation: undefined, answer: '' },
                  )
                }
              />
              Answer is actuarial notation
            </label>
          ) : null}
          {exercise.type === 'math' && exercise.notation === 'ian' ? (
            <ActuarialSymbolFields forAnswer start={exercise.answer} onHtml={(answer) => setExercise((current) => ({ ...current, answer }))} />
          ) : (
            <label>
              Answer
              <input className="answer-input" autoCapitalize="none" value={exercise.answer} onChange={(event) => setExercise({ ...exercise, answer: event.target.value })} />
            </label>
          )}
          <label>
            Hint
            <input className="answer-input" value={exercise.hint} onChange={(event) => setExercise({ ...exercise, hint: event.target.value })} />
          </label>
        </>
      ) : null}
      {choice.startsWith('explore-') ? (
        <>
          <label>
            Plot title
            <input className="answer-input" value={plot.title} onChange={(event) => setPlot({ ...plot, title: event.target.value })} />
          </label>
          <label>
            Function
            <input className="answer-input" autoCapitalize="none" value={plot.fn} onChange={(event) => setPlot({ ...plot, fn: event.target.value })} />
          </label>
          <label>
            Parameters: id, label, min, max, step, value
            <textarea className="section-notes editor-code" rows={3} spellCheck={false} value={plot.params} onChange={(event) => setPlot({ ...plot, params: event.target.value })} />
          </label>
          <label>
            From
            <input className="answer-input" type="number" value={plot.xmin} onChange={(event) => setPlot({ ...plot, xmin: number(event.target.value, plot.xmin) })} />
          </label>
          <label>
            To
            <input className="answer-input" type="number" value={plot.xmax} onChange={(event) => setPlot({ ...plot, xmax: number(event.target.value, plot.xmax) })} />
          </label>
          {choice === 'explore-2d' ? (
            <>
              <label>
                x label
                <input className="answer-input" value={plot.xlabel ?? ''} onChange={(event) => setPlot({ ...plot, xlabel: event.target.value })} />
              </label>
              <label>
                y label
                <input className="answer-input" value={plot.ylabel ?? ''} onChange={(event) => setPlot({ ...plot, ylabel: event.target.value })} />
              </label>
            </>
          ) : (
            <>
              <label>
                y from
                <input className="answer-input" type="number" value={plot.ymin ?? -3} onChange={(event) => setPlot({ ...plot, ymin: number(event.target.value, plot.ymin ?? -3) })} />
              </label>
              <label>
                y to
                <input className="answer-input" type="number" value={plot.ymax ?? 3} onChange={(event) => setPlot({ ...plot, ymax: number(event.target.value, plot.ymax ?? 3) })} />
              </label>
            </>
          )}
          <label>
            Height (px)
            <input className="answer-input" type="number" value={plot.height ?? 260} onChange={(event) => setPlot({ ...plot, height: number(event.target.value, plot.height ?? 260) })} />
          </label>
        </>
      ) : null}
      {choice === 'ian-symbol' ? <ActuarialSymbolForm onInsert={onInsert} /> : null}
      {choice === 'ian-macro' ? <ActuarialMacroForm onInsert={onInsert} /> : null}
      {problem ? <p role="alert">{problem}</p> : null}
      {choice.startsWith('ian-') ? null : (
        <div className="tool-actions">
          <button data-tip="insert-block" type="button" onClick={insert}>
            Insert block
          </button>
        </div>
      )}
    </div>
  );
}
