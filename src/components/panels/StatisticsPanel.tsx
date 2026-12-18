import { useState } from 'react';
import { insertIntoDraft } from '../../editor/insert';
import { escapeHtml, statisticsBlockHtml } from '../../editor/snippets';
import {
  compute,
  defaultParams,
  distributionNames,
  operationNames,
  parseParams,
  type Distribution,
  type Operation,
  type StatConfig,
  type StatResult,
} from '../../statistics/compute';
import { StatisticsResult } from './StatisticsResult';

type Form = { op: Operation; dist: Distribution; params: string; data: string };

const guides: Record<Distribution, string> = {
  normal: 'mean (or mu) and sd (or sigma); variance or precision also work.',
  poisson: 'mean, mu or lambda.',
  exponential: 'rate or lambda, or mean, or scale.',
  gamma: 'shape with scale or rate, or mean with sd or variance.',
  binomial: 'n trials and probability p, or mean; samples sets how many to simulate.',
};

const EXAMPLES: Array<{ name: string; form: Partial<Form> }> = [
  { name: 'Summary', form: { op: 'summary', data: '1, 2, 3, 5, 8, 13, 21', params: '' } },
  { name: 'Normal', form: { op: 'distribution', dist: 'normal', params: 'mean=0, sd=1, x=1.96, p=0.975', data: '' } },
  { name: 'Simulation', form: { op: 'simulation', dist: 'normal', params: 'mean=100, sd=15, n=1000, seed=42', data: '' } },
  { name: 'Regression', form: { op: 'regression', data: '1,2\n2,3.9\n3,6.1\n4,7.9\n5,10.2', params: '' } },
  {
    name: 'Life table',
    form: { op: 'life-table', params: 'age0=60, radix=100000', data: '0.010, 0.011, 0.013, 0.016, 0.020, 0.026, 0.034, 0.045, 0.060, 0.080' },
  },
];

function calloutHtml({ title, columns, rows }: StatResult): string {
  const cells = (row: Array<string | number>, cell: string) => `<tr>${row.map((value) => `<${cell}>${escapeHtml(String(value))}</${cell}>`).join('')}</tr>`;
  const head = columns ? `<thead>${cells(columns, 'th')}</thead>` : '';
  return `<div class="callout ex">\n  <div class="callout-tag">Statistics result: ${escapeHtml(title)}</div>\n  <table>${head}<tbody>${rows.map((row) => cells(row, 'td')).join('')}</tbody></table>\n</div>\n`;
}

// Parameters that were offered, not typed; choosing another distribution may replace them.
const offered = new Set(['', ...Object.values(defaultParams), ...EXAMPLES.map((example) => example.form.params ?? '')]);

/** The result as v4.9.22 also showed it: the numbers, and what they were computed from. */
function rawResult({ op, dist, params }: StatConfig, { columns, rows, normalizedParams }: StatResult): string {
  const result = columns
    ? rows.map((row) => Object.fromEntries(columns.map((column, i) => [column, row[i]])))
    : Object.fromEntries(rows.map(([name, value]) => [name, value]));
  return JSON.stringify({ operation: op, dist, params, normalizedParams, result }, null, 2);
}

export default function StatisticsPanel({ theme, layoutKey }: { theme: 'light' | 'dark'; layoutKey: string }) {
  const [form, setForm] = useState<Form>({ op: 'summary', dist: 'normal', params: defaultParams.normal, data: '1, 2, 3, 5, 8, 13, 21' });
  const [inserted, setInserted] = useState('');
  const [outcome, setOutcome] = useState<{ result: StatResult | null; config?: StatConfig; status: string }>({
    result: null,
    status: 'Choose an operation and run it.',
  });
  const set = (change: Partial<Form>) => setForm((current) => ({ ...current, ...change }));

  function run() {
    try {
      const config = { op: form.op, dist: form.dist, params: parseParams(form.params), data: form.data };
      setOutcome({ result: compute(config), config, status: 'Done.' });
      setInserted('');
    } catch (cause) {
      setOutcome({ result: null, status: cause instanceof Error ? cause.message : 'That could not be calculated.' });
    }
  }

  return (
    <>
      <h1>Statistics</h1>
      <form
        className="tool-form"
        onSubmit={(event) => {
          event.preventDefault();
          run();
        }}
      >
        <label>
          Operation
          <select className="answer-input" value={form.op} onChange={(event) => set({ op: event.target.value as Operation })}>
            {Object.entries(operationNames).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Distribution
          <select
            className="answer-input"
            value={form.dist}
            onChange={(event) => {
              const dist = event.target.value as Distribution;
              set({ dist, ...(offered.has(form.params.trim()) ? { params: defaultParams[dist] } : {}) });
            }}
          >
            {Object.entries(distributionNames).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Parameters
          <input className="answer-input" autoCapitalize="none" value={form.params} onChange={(event) => set({ params: event.target.value })} />
        </label>
        <p className="surface-scale">{guides[form.dist]}</p>
        <label>
          Data
          <textarea className="section-notes" rows={4} spellCheck={false} value={form.data} onChange={(event) => set({ data: event.target.value })} />
        </label>
        <div className="tool-actions">
          <button data-tip="run-stats" type="submit">Run</button>
          <button
            data-tip="clear-stats"
            type="button"
            onClick={() => {
              set({ data: '', params: defaultParams[form.dist] });
              setOutcome({ result: null, status: 'Cleared.' });
            }}
          >
            Clear
          </button>
        </div>
        <div className="tool-actions">
          {EXAMPLES.map((example) => (
            <button
              data-tip="stats-example"
              key={example.name}
              type="button"
              onClick={() => {
                set(example.form);
                setOutcome({ result: null, status: 'Example loaded.' });
              }}
            >
              {example.name} example
            </button>
          ))}
        </div>
      </form>
      <p role="status" aria-label="Result">
        {outcome.status}
      </p>
      {outcome.result ? (
        <StatisticsResult result={outcome.result} sourceId="statistics-panel" lessonId="tools" sectionId="statistics" theme={theme} layoutKey={layoutKey} />
      ) : null}
      {outcome.result && outcome.config ? (
        <pre className="guide-code" aria-label="Raw result" tabIndex={0}>
          {rawResult(outcome.config, outcome.result)}
        </pre>
      ) : null}
      {outcome.result && outcome.config ? (
        <div className="tool-actions">
          <button data-tip="insert-stats" type="button" onClick={() => setInserted(insertIntoDraft(statisticsBlockHtml(outcome.config!, outcome.result!.title)))}>
            Insert statistics block
          </button>
          <button data-tip="insert-callout" type="button" onClick={() => setInserted(insertIntoDraft(calloutHtml(outcome.result!)))}>
            Insert result as a callout
          </button>
        </div>
      ) : null}
      <p role="status" aria-label="Insertion">
        {inserted}
      </p>
    </>
  );
}
