import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { readExploration, type Exploration as Spec } from '../../explore/exploration';
import { runHidden } from '../../sandbox/frame';
import { PlotlyBlock } from '../renderers/PlotlyBlock';
import { Surface } from './Surface';

type ExplorationProps = {
  attributes: Record<string, string>;
  sourceId: string;
  lessonId: string;
  sectionId: string;
  theme: 'light' | 'dark';
  layoutKey: string;
};

const spread = ([low, high]: [number, number], count: number) => Array.from({ length: count }, (_, i) => low + (i * (high - low)) / (count - 1));

export default function Exploration({ attributes, ...context }: ExplorationProps) {
  const spec = useMemo(() => readExploration(attributes), [attributes]);
  if (!spec) {
    return (
      <p className="unsupported-block" role="note">
        {attributes['data-title'] ?? 'This exploration'} cannot be drawn: check its function, ranges and parameters.
      </p>
    );
  }
  return <Explorer spec={spec} {...context} />;
}

function Explorer({ spec, sourceId, ...context }: { spec: Spec } & Omit<ExplorationProps, 'attributes'>) {
  const id = useId();
  const [values, setValues] = useState(() => Object.fromEntries(spec.params.map((p) => [p.id, p.value])));

  const samples = useSamples(spec, values);

  return (
    <figure className="exploration">
      <figcaption>{spec.title}</figcaption>
      {!samples ? (
        <p role="status">Drawing the chart…</p>
      ) : 'problem' in samples ? (
        <p className="unsupported-block" role="note">
          {spec.title}: {samples.problem}
        </p>
      ) : spec.kind === '2d' ? (
        <Curve spec={spec} rows={samples.rows} sourceId={sourceId} {...context} />
      ) : (
        <SurfaceOf spec={spec} rows={samples.rows} />
      )}
      {spec.params.map((p) => (
        <div key={p.id} className="exploration-slider">
          <label htmlFor={`${id}-${p.id}`}>
            {p.label} <output>{values[p.id]}</output>
          </label>
          <input
            id={`${id}-${p.id}`}
            type="range"
            min={p.min}
            max={p.max}
            step={p.step}
            value={values[p.id]}
            onChange={(event) => setValues((current) => ({ ...current, [p.id]: Number(event.target.value) }))}
          />
        </div>
      ))}
    </figure>
  );
}

type Values = Record<string, number>;
/** The formula's values, a row for each y (one row for a curve). */
type Samples = { rows: number[][] } | { problem: string };

/** The rows a frame sent back, or null when they are not what was asked for. A gap becomes NaN. */
function rowsFrom(reply: unknown, width: number, height: number): number[][] | null {
  if (!Array.isArray(reply) || reply.length !== height) return null;
  if (!reply.every((row) => Array.isArray(row) && row.length === width)) return null;
  return (reply as unknown[][]).map((row) => row.map((z) => (typeof z === 'number' && Number.isFinite(z) ? z : Number.NaN)));
}

/** Computes a readable formula here, and any other one in the sandbox (ADR-0037). */
function useSamples(spec: Spec, values: Values): Samples | undefined {
  const surface = spec.kind === '3d';
  const grid = useMemo(
    () => (surface ? { xs: spread(spec.xrange, 31), ys: spread(spec.yrange, 31) } : { xs: spread(spec.xrange, 300), ys: [0] }),
    [spec, surface],
  );
  const read = useMemo(
    () => (spec.evaluate ? { rows: grid.ys.map((y) => grid.xs.map((x) => spec.evaluate!(x, y, values))) } : undefined),
    [spec, grid, values],
  );

  const [ran, setRan] = useState<Samples>();
  // One run at a time: a dragged slider would otherwise stop each run before it answers.
  const wanted = useRef(values);
  const stop = useRef<(() => void) | null>(null);
  const start = useRef(() => {});
  start.current = () => {
    const params = wanted.current;
    stop.current = runHidden({ kind: 'sample', code: spec.source, surface, ...grid, params }, (reply) => {
      stop.current = null;
      const rows = 'done' in reply ? rowsFrom(reply.done, grid.xs.length, grid.ys.length) : null;
      setRan(rows ? { rows } : { problem: 'error' in reply ? reply.error : 'The formula gave no values.' });
      if (wanted.current !== params) start.current();
    });
  };
  useEffect(() => {
    if (spec.evaluate) return;
    wanted.current = values;
    if (!stop.current) start.current();
  }, [spec, values]);
  useEffect(
    () => () => {
      stop.current?.();
      stop.current = null;
    },
    [spec],
  );

  return read ?? ran;
}

function Curve({ spec, rows, sourceId, ...context }: { spec: Spec; rows: number[][] } & Omit<ExplorationProps, 'attributes'>) {
  const source = useMemo(() => {
    const x = spread(spec.xrange, rows[0].length);
    const y = rows[0].map((result) => (Number.isFinite(result) ? result : null));
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim();
    return {
      sourceId,
      plotId: sourceId,
      title: spec.title,
      height: 220,
      data: [{ x, y, type: 'scatter', mode: 'lines', line: { color: accent, width: 2.5 } }],
      // The caption above names the chart; an empty layout title keeps it from being drawn twice.
      layout: { title: { text: '' }, xaxis: { title: spec.xlabel }, yaxis: { title: spec.ylabel }, margin: { t: 10, b: 44, l: 44, r: 10 } },
      config: { displayModeBar: false, responsive: true },
    };
    // The theme is part of the source: the line takes its accent color.
  }, [spec, rows, sourceId, context.theme]);

  return <PlotlyBlock source={source} {...context} />;
}

function SurfaceOf({ spec, rows: heights }: { spec: Spec; rows: number[][] }) {
  const peak = heights.flat().reduce((max, z) => (Number.isFinite(z) ? Math.max(max, Math.abs(z)) : max), 0);

  return (
    <>
      <Surface heights={heights} xrange={spec.xrange} yrange={spec.yrange} label={spec.title} />
      <p className="surface-scale">
        x {spec.xrange.join(' to ')} · y {spec.yrange.join(' to ')} · highest |z| {peak.toFixed(2)}
      </p>
    </>
  );
}
