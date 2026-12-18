import { useEffect, useId, useRef, useState } from 'react';
import { readExploration, type Exploration as Spec } from '../../explore/exploration';
import { loadPlotly, plotLayout, resizeShown } from '../../scripts/native';

type ExplorationProps = {
  attributes: Record<string, string>;
  sourceId: string;
  theme: 'light' | 'dark';
};

const spread = ([low, high]: [number, number], count: number) => Array.from({ length: count }, (_, i) => low + (i * (high - low)) / (count - 1));

export default function Exploration({ attributes, ...context }: ExplorationProps) {
  // Read once for each widget: the attributes object is new on every draw of the section.
  const key = JSON.stringify(attributes);
  const [read, setRead] = useState(() => ({ key, spec: readExploration(attributes) }));
  if (read.key !== key) setRead({ key, spec: readExploration(attributes) });
  if (!read.spec) {
    return (
      <p className="unsupported-block" role="note">
        {attributes['data-title'] ?? 'This exploration'} cannot be drawn: check its function, ranges and parameters.
      </p>
    );
  }
  return <Explorer key={read.key} spec={read.spec} {...context} />;
}

function Explorer({ spec, sourceId, theme }: { spec: Spec } & Omit<ExplorationProps, 'attributes'>) {
  const id = useId();
  const [values, setValues] = useState(() => Object.fromEntries(spec.params.map((p) => [p.id, p.value])));
  const plot = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const draw = (Plotly: NonNullable<ReturnType<typeof loadPlotly.now>>) => {
      const element = plot.current;
      if (cancelled || !element) return;
      const [data, layout] = spec.kind === '2d' ? curve(spec, values) : surface(spec, values);
      void Plotly.react(element, data, layout, { displayModeBar: false, responsive: true });
    };
    const loaded = loadPlotly.now();
    if (loaded) draw(loaded);
    else loadPlotly().then(draw, () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [spec, values, theme]);

  useEffect(() => {
    const element = plot.current!;
    let Plotly: Awaited<ReturnType<typeof loadPlotly>> | undefined;
    loadPlotly().then(
      (library) => (Plotly = library),
      () => undefined, // Said by the effect that draws.
    );
    const drawn = () => element.classList.contains('js-plotly-plot');
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => resizeShown(Plotly, element));
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      if (drawn()) Plotly?.purge(element);
    };
  }, []);

  return (
    <figure className="exploration">
      <figcaption>{spec.title}</figcaption>
      <div ref={plot} id={sourceId} className="exploration-plot" role="group" aria-label={spec.title} style={spec.height ? { height: spec.height } : undefined} />
      {failed ? (
        <p className="unsupported-block" role="note">
          {spec.title}: the chart library could not load.
        </p>
      ) : null}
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

/** A point where the formula throws is a gap on a curve and 0 on a surface, as in v4.9.22. */
function at(spec: Spec, x: number, y: number, values: Values) {
  try {
    return spec.evaluate(x, y, values);
  } catch {
    return spec.kind === '3d' ? 0 : null;
  }
}

function curve(spec: Spec, values: Values): [unknown[], unknown] {
  const layout = plotLayout();
  const x = spread(spec.xrange, 300);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim();
  return [
    [{ x, y: x.map((value) => at(spec, value, 0, values)), mode: 'lines', line: { color: accent, width: 2.5 } }],
    {
      ...layout,
      xaxis: { ...layout.xaxis, title: spec.xlabel },
      yaxis: { ...layout.yaxis, title: spec.ylabel },
      margin: { t: 10, b: 44, l: 44, r: 10 },
    },
  ];
}

function surface(spec: Spec, values: Values): [unknown[], unknown] {
  const layout = plotLayout();
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const [accent, ground, high] = [token('--color-accent'), token('--color-surface'), token('--color-text')];
  const xs = spread(spec.xrange, 40);
  const ys = spread(spec.yrange, 40);
  const axis = { gridcolor: layout.xaxis.gridcolor, zerolinecolor: layout.xaxis.gridcolor, color: layout.xaxis.color };
  return [
    [
      {
        type: 'surface',
        x: xs,
        y: ys,
        z: ys.map((y) => xs.map((x) => at(spec, x, y, values))),
        colorscale: [
          [0, ground],
          [0.5, accent],
          [1, high],
        ],
        showscale: false,
        opacity: 0.92,
        contours: { z: { show: true, color: accent, width: 1, usecolormap: false } },
      },
    ],
    {
      ...layout,
      scene: { xaxis: { ...axis, title: spec.xlabel }, yaxis: { ...axis, title: spec.ylabel }, zaxis: { ...axis }, bgcolor: 'rgba(0,0,0,0)', camera: { eye: { x: 1.4, y: 1.4, z: 1.1 } } },
      margin: { t: 0, b: 0, l: 0, r: 0 },
    },
  ];
}
