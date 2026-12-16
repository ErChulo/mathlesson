import type { MathJsInstance } from 'mathjs';
import { useState } from 'react';
import { calculate, operations, type Calculation, type Operation, type Result } from '../../calculator/calculate';
import { insertIntoDraft } from '../../editor/insert';
import { escapeHtml } from '../../editor/snippets';
import { MathText } from '../quiz/MathText';

/** The ways v4.9.22 put a result into a lesson. */
function resultHtml(kind: string, { raw, latex }: Result, { operation, input }: Calculation): string {
  const tex = escapeHtml(latex);
  if (kind === 'inline') return `\\(${tex}\\)`;
  if (kind === 'display') return `<div class="math-display">\n  \\[ ${tex} \\]\n</div>\n`;
  const [tag, variant] = kind === 'step' ? [`Calculator step: ${operation}`, 'ex'] : ['Calculator result', 'id'];
  return `<div class="callout ${variant}">\n  <div class="callout-tag">${tag}</div>\n  <p>Input: <code>${escapeHtml(input)}</code></p>\n  \\[ ${tex} \\]\n  <p>Result: <code>${escapeHtml(raw)}</code></p>\n</div>\n`;
}

const INSERTS = [
  ['inline', 'Insert as inline math'],
  ['display', 'Insert as display math'],
  ['step', 'Insert as a worked step'],
  ['callout', 'Insert as a callout'],
];

const EXAMPLES: Array<{ name: string; operation: Operation; input: string }> = [
  { name: 'Simplify', operation: 'simplify', input: '(x^2 + 2*x + 1)/(x + 1)' },
  { name: 'Derivative', operation: 'differentiate', input: 'sin(x)*e^x' },
  { name: 'Integral', operation: 'integrate', input: 'x^2 + 3*x + 2' },
  { name: 'Solve', operation: 'solve', input: 'x^2 - 5*x + 6 = 0' },
  { name: 'Numeric', operation: 'evaluate', input: 'sqrt(2) + sin(pi/4)' },
];

/** Made once: making it takes a while, and the calculator limits it once. */
let mathjs: MathJsInstance | undefined;

export default function CalculatorPanel() {
  const [form, setForm] = useState<Calculation>({ operation: 'evaluate', input: 'x^2 + 2*x + 1', variable: 'x', substitutions: '' });
  const [result, setResult] = useState<Result | null>(null);
  const [status, setStatus] = useState('Enter an expression and run an operation.');
  const [inserted, setInserted] = useState('');
  // The result belongs to the input it came from, even after the form changes.
  const [ran, setRan] = useState(form);
  const set = (change: Partial<Calculation>) => setForm((current) => ({ ...current, ...change }));

  async function run() {
    try {
      const [{ default: nerdamer }, { create, all }] = await Promise.all([import('nerdamer'), import('mathjs')]);
      setResult(calculate({ nerdamer, math: (mathjs ??= create(all)) }, form));
      setRan(form);
      setInserted('');
      setStatus('Done.');
    } catch (cause) {
      setResult(null);
      setStatus(cause instanceof Error ? cause.message : 'That could not be calculated.');
    }
  }

  return (
    <>
      <h1>Calculator</h1>
      <form
        className="tool-form"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <label>
          Expression or equation
          <textarea className="section-notes" rows={3} spellCheck={false} autoCapitalize="none" value={form.input}
            onChange={(event) => set({ input: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
              event.preventDefault();
              void run();
            }}
          />
        </label>
        <label>
          Operation
          <select className="answer-input" value={form.operation} onChange={(event) => set({ operation: event.target.value as Operation })}>
            {operations.map((op) => (
              <option key={op.id} value={op.id}>
                {op.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Variable
          <input className="answer-input" autoCapitalize="none" value={form.variable} onChange={(event) => set({ variable: event.target.value })} />
        </label>
        <label>
          Substitutions
          <input className="answer-input" autoCapitalize="none" placeholder="x=2, y=3" value={form.substitutions} onChange={(event) => set({ substitutions: event.target.value })} />
        </label>
        <div className="tool-actions">
          <button data-tip="run-calc" type="submit">Run</button>
          <button
            data-tip="clear-calc"
            type="button"
            onClick={() => {
              set({ input: '', substitutions: '' });
              setResult(null);
              setStatus('Cleared.');
            }}
          >
            Clear
          </button>
        </div>
        <div className="tool-actions">
          {EXAMPLES.map(({ name, operation, input }) => (
            <button
              data-tip="calc-example"
              key={name}
              type="button"
              onClick={() => {
                set({ operation, input, variable: 'x', substitutions: '' });
                setResult(null);
              }}
            >
              {name} example
            </button>
          ))}
        </div>
      </form>
      <div role="status" aria-label="Result" className="tool-result">
        <p>{status}</p>
        {result ? (
          <>
            <p>
              <MathText text={`\\[${result.latex}\\]`} />
            </p>
            <pre>{`engine: ${result.engine}\noperation: ${ran.operation}\ninput: ${ran.input}\nresult: ${result.raw}`}</pre>
          </>
        ) : null}
      </div>
      {result ? (
        <div className="tool-actions">
          {INSERTS.map(([kind, label]) => (
            <button data-tip={`insert-${kind}`} key={kind} type="button" onClick={() => setInserted(insertIntoDraft(resultHtml(kind, result, ran)))}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      <p role="status" aria-label="Insertion">
        {inserted}
      </p>
    </>
  );
}
