import { describe, expect, it } from 'vitest';
import { phaseOneLessons } from '../../app/phaseOneData';
import {
  findUnsupportedPlotlyFeatures,
  PLOTLY_BUNDLE_TRACE_TYPES,
  PLOTLY_UNSUPPORTED_LAYOUT_KEYS,
  type PlotlySource,
} from './plotlyAdapter';

// Gate G6 / ADR-0017: the app ships the partial bundle plotly.js-basic-dist-min. A lesson that
// uses a trace type or a subplot the bundle lacks must fail here, not at runtime in a classroom.

const lessonPlots = phaseOneLessons.flatMap((lesson) =>
  lesson.sections.flatMap((section) =>
    (section.plotlyBlocks ?? []).map((source) => ({ where: `${lesson.key}/${section.id}/${source.sourceId}`, source })),
  ),
);

const plot = (overrides: Partial<PlotlySource>): PlotlySource => ({
  sourceId: 's',
  plotId: 'p',
  data: [{ type: 'scatter', x: [0], y: [0] }],
  ...overrides,
});

describe('Plotly partial bundle support (G6)', () => {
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

  it('the allowlist equals the trace types registered by the shipped bundle', async () => {
    const module = (await import('plotly.js-basic-dist-min')) as { default?: unknown };
    const Plotly = (module.default ?? module) as { PlotSchema: { get(): { traces: Record<string, unknown> } } };
    const registered = Object.keys(Plotly.PlotSchema.get().traces).sort();

    expect([...PLOTLY_BUNDLE_TRACE_TYPES].sort()).toEqual(registered);
  });
});
