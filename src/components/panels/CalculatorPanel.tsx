import { useState } from 'react';
import { calculate, operations, type Calculation, type Operation, type Result } from '../../calculator/calculate';
import { MathText } from '../quiz/MathText';

const EXAMPLES: Array<{ name: string; operation: Operation; input: string }> = [
  { name: 'Simplify', operation: 'simplify', input: '(x^2 + 2*x + 1)/(x + 1)' },
  { name: 'Derivative', operation: 'differentiate', input: 'sin(x)*e^x' },
  { name: 'Integral', operation: 'integrate', input: 'x^2 + 3*x + 2' },
  { name: 'Solve', operation: 'solve', input: 'x^2 - 5*x + 6 = 0' },
  { name: 'Numeric', operation: 'evaluate', input: 'sqrt(2) + sin(pi/4)' },
];

export default function CalculatorPanel() {
  const [form, setForm] = useState<Calculation>({ operation: 'evaluate', input: 'x^2 + 2*x + 1', variable: 'x', substitutions: '' });
  const [result, setResult] = useState<Result | null>(null);
  const [status, setStatus] = useState('Enter an expression and run an operation.');
  const set = (change: Partial<Calculation>) => setForm((current) => ({ ...current, ...change }));

  async function run() {
    try {
      const { default: engine } = await import('nerdamer');
      setResult(calculate(engine, form));
      setStatus('Done.');
    } catch (cause) {
      setResult(null);
      setStatus(cause instanceof Error ? cause.message : 'That could not be calculated.');
    }
  }

  return (
    <>
      <p className="panel-eyebrow">Tools</p>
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
          <textarea className="section-notes" rows={3} spellCheck={false} autoCapitalize="none" value={form.input} onChange={(event) => set({ input: event.target.value })} />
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
          <button type="submit">Run</button>
          <button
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
            <pre>{result.raw}</pre>
          </>
        ) : null}
      </div>
    </>
  );
}
