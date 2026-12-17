import { describe, expect, it } from 'vitest';
import { builtinFigures } from '../../lessons/builtin/figures';
import {
  findUnsupportedPlotlyFeatures,
  PLOTLY_BUNDLE_TRACE_TYPES,
  PLOTLY_UNSUPPORTED_LAYOUT_KEYS,
  type PlotlySource,
} from './plotlyAdapter';

// The app ships the full Plotly, for lesson scripts. Its own charts keep to the adapter's list.

const lessonPlots = Object.entries(builtinFigures).flatMap(([lesson, figures]) =>
  Object.values(figures.plots ?? {}).map((source) => ({ where: `${lesson}/${source.sourceId}`, source })),
);

const plot = (overrides: Partial<PlotlySource>): PlotlySource => ({
  sourceId: 's',
  plotId: 'p',
  data: [{ type: 'scatter', x: [0], y: [0] }],
  ...overrides,
});

describe('Plotly bundle support (G6)', () => {
  it('the lessons contain at least one Plotly block (the check is not vacuous)', () => {
    expect(lessonPlots.length).toBeGreaterThan(0);
  });

  it.each(lessonPlots)('$where uses only trace types and layout the bundle has', ({ source }) => {
    expect(findUnsupportedPlotlyFeatures(source)).toEqual([]);
  });

  it('flags a trace type the bundle lacks (negative control)', () => {
    expect(findUnsupportedPlotlyFeatures(plot({ data: [{ type: 'surface', z: [[1]] }] }))).toEqual(['trace type "surface"']);
  });

  it('treats a trace with no type as scatter, as Plotly does', () => {
    expect(findUnsupportedPlotlyFeatures(plot({ data: [{ x: [0], y: [0] }] }))).toEqual([]);
  });

  it.each(PLOTLY_UNSUPPORTED_LAYOUT_KEYS.map((key) => [key]))('flags layout.%s, a subplot the bundle lacks (negative control)', (key) => {
    expect(findUnsupportedPlotlyFeatures(plot({ layout: { [key]: {} } }))).toEqual([`layout key "${key}"`]);
  });

  it('flags numbered subplots such as scene2 (negative control)', () => {
    expect(findUnsupportedPlotlyFeatures(plot({ layout: { scene2: {} } }))).toEqual(['layout key "scene2"']);
  });

  it('the shipped library registers every trace type the adapter allows', async () => {
    // jsdom has none, and the map traces ask for one as they load.
    window.URL.createObjectURL ??= () => 'blob:none';
    const module = (await import('plotly.js-dist-min')) as { default?: unknown };
    const Plotly = (module.default ?? module) as { PlotSchema: { get(): { traces: Record<string, unknown> } } };
    const registered = Object.keys(Plotly.PlotSchema.get().traces);

    expect(registered).toEqual(expect.arrayContaining([...PLOTLY_BUNDLE_TRACE_TYPES, 'surface', 'heatmap', 'histogram']));
  });
});
