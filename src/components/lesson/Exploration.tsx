import { useId, useMemo, useState } from 'react';
import { readExploration, type Exploration as Spec } from '../../explore/exploration';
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
        {attributes['data-title'] ?? 'This exploration'} cannot be drawn: the app reads formulas, and does not run lesson code.
      </p>
    );
  }
  return <Explorer spec={spec} {...context} />;
}

function Explorer({ spec, sourceId, ...context }: { spec: Spec } & Omit<ExplorationProps, 'attributes'>) {
  const id = useId();
  const [values, setValues] = useState(() => Object.fromEntries(spec.params.map((p) => [p.id, p.value])));

  return (
    <figure className="exploration">
      <figcaption>{spec.title}</figcaption>
      {spec.kind === '2d' ? <Curve spec={spec} values={values} sourceId={sourceId} {...context} /> : <SurfaceOf spec={spec} values={values} />}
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

function Curve({ spec, values, sourceId, ...context }: { spec: Spec; values: Values } & Omit<ExplorationProps, 'attributes'>) {
  const source = useMemo(() => {
    const x = spread(spec.xrange, 300);
    const y = x.map((at) => {
      const result = spec.evaluate(at, 0, values);
      return Number.isFinite(result) ? result : null;
    });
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
  }, [spec, values, sourceId, context.theme]);

  return <PlotlyBlock source={source} {...context} />;
}

function SurfaceOf({ spec, values }: { spec: Spec; values: Values }) {
  const heights = useMemo(() => {
    const xs = spread(spec.xrange, 31);
    return spread(spec.yrange, 31).map((y) => xs.map((x) => spec.evaluate(x, y, values)));
  }, [spec, values]);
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
