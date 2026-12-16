// A lesson's `plots` functions, v4.9.22's `(L, el) => Plotly.newPlot(el, data, layout, config)`.
// The function is read and computed (ADR-0032): `Plotly` here only notes what it was asked to draw.
import { Interpreter } from './interpret';
import { functionFrom, guarded } from './run';
import { Host, isRecord, Native, record, TableScriptError, type Record_ } from './values';

export type PlotSpec = { data: Array<Record<string, unknown>>; layout: Record<string, unknown>; config: Record<string, unknown> };

const CONFIG = ['displayModeBar', 'displaylogo', 'responsive', 'scrollZoom', 'staticPlot'];
/** Layout entries that point somewhere else. */
const DROPPED = ['images', 'mapbox', 'geo'];
const MAX_VALUES = 200_000;

/** Ordinary objects for Plotly, without functions, and without links in its text. */
function copier() {
  let values = 0;
  const copy = (value: unknown, depth: number): unknown => {
    if ((values += 1) > MAX_VALUES || depth > 12) throw new TableScriptError('The chart holds too much data.');
    if (typeof value === 'string') return value.replace(/<\/?a\b[^>]*>/gi, '');
    if (Array.isArray(value)) return value.map((item) => copy(item, depth + 1));
    if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item, depth + 1)]));
    return typeof value === 'number' || typeof value === 'boolean' || value === null ? value : undefined;
  };
  return (value: unknown) => copy(value, 0);
}

const objectOf = (value: unknown): Record_ => (isRecord(value) ? value : record());
const tracesOf = (value: unknown) => (Array.isArray(value) ? value : [value]).filter(isRecord);

export function runPlotFunction(source: string): PlotSpec {
  return guarded(() => {
    let drawn: { traces: Record_[]; layout: Record_; config: Record_ } | undefined;
    const draw = new Native(([, data, layout, config]) => {
      drawn = { traces: tracesOf(data), layout: objectOf(layout), config: objectOf(config) };
    });
    const methods: Record<string, unknown> = {
      newPlot: draw,
      react: draw,
      plot: draw,
      addTraces: new Native(([, traces]) => void drawn?.traces.push(...tracesOf(traces))),
      relayout: new Native(([, update]) => void (drawn && Object.assign(drawn.layout, objectOf(update)))),
    };
    const plotly = new Host((name) => (Object.hasOwn(methods, name) ? methods[name] : undefined));
    const element = new Host(() => undefined);
    const run = new Interpreter([
      ['Plotly', plotly],
      ['el', element],
      ['window', new Host((name) => (name === 'Plotly' ? plotly : undefined))],
    ]);
    // `L` was the theme's layout. The chart adapter applies the theme, so these start empty.
    const themed = Object.assign(record(), ...['font', 'margin', 'xaxis', 'yaxis', 'legend'].map((key) => ({ [key]: record() }))) as Record_;
    run.invoke(functionFrom(run, source, 'chart'), [themed, element]);
    if (!drawn) throw new TableScriptError('The chart function draws nothing: it has to call Plotly.newPlot.');

    return toPlotSpec(drawn);
  });
}

type Drawn = { traces: unknown; layout: unknown; config: unknown };

/** The sandbox's plain objects as the reader's records, which have no prototype. */
function asRecords(value: unknown, depth = 0): unknown {
  if (depth > 12) throw new TableScriptError('The chart holds too much data.');
  if (Array.isArray(value)) return value.map((item) => asRecords(item, depth + 1));
  if (typeof value !== 'object' || value === null) return value;
  return Object.assign(record(), Object.fromEntries(Object.entries(value).map(([key, item]) => [key, asRecords(item, depth + 1)])));
}

/** What a chart function asked for in the sandbox, as data fit for the chart adapter. */
export const toPlotSpecFromSandbox = (asked: unknown) => toPlotSpec(asRecords(asked) as Drawn);

function toPlotSpec(asked: Drawn): PlotSpec {
  const drawn = { traces: tracesOf(asked.traces), layout: objectOf(asked.layout), config: objectOf(asked.config) };
    const copy = copier();
    const layout = copy(drawn.layout) as Record<string, unknown>;
    for (const [key, value] of Object.entries(layout)) {
      if (DROPPED.includes(key) || (value && typeof value === 'object' && !Object.keys(value).length)) delete layout[key];
    }
    const config = Object.fromEntries(Object.entries(drawn.config).filter(([key]) => CONFIG.includes(key)));
    return { data: copy(drawn.traces) as PlotSpec['data'], layout, config: copy(Object.assign(record(), config)) as PlotSpec['config'] };
}
