import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdapterDiagnostic, RendererContext } from '../core/types';
import { testPaletteA, testPaletteB } from '../../test/palettes';
import {
  createPlotlyAdapter,
  createPlotlyBaseLayout,
  createPlotlyLayout,
  createPlotlyThemeRelayout,
  type PlotlyRenderer,
  type PlotlySource,
} from './plotlyAdapter';

function createContext(
  diagnostics: AdapterDiagnostic[] = [],
  overrides: Partial<Pick<RendererContext, 'containerSize' | 'isVisible' | 'scheduleAfterVisible' | 'theme' | 'palette'>> = {},
): RendererContext {
  return {
    lessonId: 'test-lesson',
    sectionId: 'test-section',
    blockId: 'test-plot',
    rendererId: 'plotly',
    phase: 'app',
    theme: overrides.theme ?? 'dark',
    palette: overrides.palette ?? testPaletteA,
    reducedMotion: false,
    isMobile: false,
    isVisible: overrides.isVisible ?? true,
    containerSize: overrides.containerSize ?? { width: 640, height: 360 },
    reportDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
    scheduleAfterVisible: overrides.scheduleAfterVisible ?? ((callback) => callback()),
  };
}

function createFakeRenderer(): PlotlyRenderer {
  return {
    newPlot: vi.fn(() => undefined),
    react: vi.fn(() => undefined),
    relayout: vi.fn(() => undefined),
    purge: vi.fn(() => undefined),
    Plots: {
      resize: vi.fn(() => undefined),
    },
  };
}

const plotlySource: PlotlySource = {
  sourceId: 'plotly-source',
  plotId: 'phase-2-plotly-demo',
  title: 'Line chart',
  height: 320,
  data: [{ x: [0, 1, 2], y: [0, 1, 4], mode: 'lines+markers', type: 'scatter' }],
  layout: { xaxis: { title: 'x' }, yaxis: { title: 'y' } },
  config: { displayModeBar: false },
};

describe('plotlyAdapter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the expected validation result shape for valid structured source', () => {
    const adapter = createPlotlyAdapter(createFakeRenderer());

    expect(adapter.validate(plotlySource)).toEqual({ ok: true, source: plotlySource, diagnostics: [] });
  });

  it('reports invalid trace roots through validation diagnostics', () => {
    const adapter = createPlotlyAdapter(createFakeRenderer());
    const validation = adapter.validate({ ...plotlySource, data: 'not traces' });

    expect(validation.ok).toBe(false);
    expect(validation.diagnostics[0]).toMatchObject({ rendererId: 'plotly', severity: 'error', code: 'plotly-invalid-source' });
  });

  it('G6: rejects a trace type the partial bundle lacks, before loading Plotly', () => {
    const provider = vi.fn(createFakeRenderer);
    const adapter = createPlotlyAdapter(provider);
    const validation = adapter.validate({ ...plotlySource, data: [{ type: 'surface', z: [[1, 2]] }] });

    expect(validation.ok).toBe(false);
    expect(validation.diagnostics[0]).toMatchObject({ rendererId: 'plotly', severity: 'error', code: 'plotly-unsupported-trace' });
    expect(provider).not.toHaveBeenCalled();
  });

  it('G6: rejects a 3D scene layout, which the partial bundle lacks', () => {
    const adapter = createPlotlyAdapter(createFakeRenderer());
    const validation = adapter.validate({ ...plotlySource, layout: { scene: { xaxis: { title: 'x' } } } });

    expect(validation.ok).toBe(false);
    expect(validation.diagnostics[0]).toMatchObject({ code: 'plotly-unsupported-trace' });
  });

  it('mounts visible containers with newPlot, baseline config, metadata, and source preservation', async () => {
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const container = document.createElement('div');

    const instance = await adapter.mount({ source: plotlySource, container, context: createContext() });

    expect(renderer.newPlot).toHaveBeenCalledWith(
      container,
      plotlySource.data,
      expect.objectContaining({ height: 320, paper_bgcolor: 'rgba(0,0,0,0)' }),
      expect.objectContaining({ displayModeBar: false, responsive: true }),
    );
    expect(container.dataset.rendererAdapter).toBe('plotly');
    expect(container.dataset.plotlyPlotId).toBe(plotlySource.plotId);
    expect(container.dataset.plotlySource).toBeUndefined();
    expect(container.style.minHeight).toBe('320px');
    expect(instance.mounted).toBe(true);
  });

  it('defers hidden or zero-width containers until the visibility scheduler runs', async () => {
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const diagnostics: AdapterDiagnostic[] = [];
    let afterVisible: (() => void) | undefined;
    const container = document.createElement('div');

    const instance = await adapter.mount({
      source: plotlySource,
      container,
      context: createContext(diagnostics, {
        isVisible: false,
        containerSize: { width: 0, height: 0 },
        scheduleAfterVisible: (callback) => {
          afterVisible = callback;
        },
      }),
    });

    expect(instance.mounted).toBe(false);
    expect(renderer.newPlot).not.toHaveBeenCalled();
    expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'plotly-hidden-container' }));

    afterVisible?.();
    await Promise.resolve();
    await Promise.resolve();

    expect(renderer.newPlot).toHaveBeenCalledTimes(1);
  });

  it('updates mounted plots with react without replacing the container', async () => {
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const container = document.createElement('div');
    const context = createContext();
    const instance = await adapter.mount({ source: plotlySource, container, context });
    const nextSource = { ...plotlySource, data: [{ x: [0, 1], y: [2, 3], type: 'bar' }] };

    const nextInstance = await adapter.update?.({ source: nextSource, instance, container, context });

    expect(nextInstance).toBe(instance);
    expect(renderer.react).toHaveBeenCalledWith(container, nextSource.data, expect.any(Object), expect.any(Object));
    expect(nextInstance?.source).toEqual(nextSource);
    expect(container.dataset.plotlySource).toBeUndefined();
  });

  it('resizes and applies theme relayout to mounted plots', async () => {
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const container = document.createElement('div');
    const instance = await adapter.mount({ source: plotlySource, container, context: createContext() });

    adapter.resize?.({ instance, container, context: createContext([], { theme: 'light', palette: testPaletteB }) });

    expect(renderer.relayout).toHaveBeenCalledWith(container, createPlotlyThemeRelayout(testPaletteB));
    expect(renderer.Plots.resize).toHaveBeenCalledWith(container);
  });

  it('skips duplicate initialization for unchanged source', async () => {
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const diagnostics: AdapterDiagnostic[] = [];
    const container = document.createElement('div');
    const context = createContext(diagnostics);
    const firstInstance = await adapter.mount({ source: plotlySource, container, context });
    const secondInstance = await adapter.mount({ source: plotlySource, container, context });

    expect(secondInstance).toBe(firstInstance);
    expect(renderer.newPlot).toHaveBeenCalledTimes(1);
    expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'plotly-duplicate-mount-skipped' }));
  });

  it('cleans up Plotly instances with purge on unmount', async () => {
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const container = document.createElement('div');
    const context = createContext();
    const instance = await adapter.mount({ source: plotlySource, container, context });

    adapter.unmount({ instance, container, context });

    expect(renderer.purge).toHaveBeenCalledWith(container);
    expect(container.innerHTML).toBe('');
    expect(container.dataset.rendererAdapter).toBeUndefined();
    expect(container.dataset.plotlySource).toBeUndefined();
  });

  it('preserves canonical source for export', () => {
    const adapter = createPlotlyAdapter(createFakeRenderer());
    const exported = adapter.export?.({ source: plotlySource, instance: null, target: { kind: 'json' }, context: createContext() });

    expect(exported).toBe(plotlySource);
  });

  it('reports render errors and leaves an accessible fallback message', async () => {
    const renderer = createFakeRenderer();
    vi.mocked(renderer.newPlot).mockImplementation(() => {
      throw new Error('boom');
    });
    const adapter = createPlotlyAdapter(renderer);
    const diagnostics: AdapterDiagnostic[] = [];
    const container = document.createElement('div');

    await expect(adapter.mount({ source: plotlySource, container, context: createContext(diagnostics) })).rejects.toThrow('boom');

    expect(container).toHaveTextContent('Plotly could not render this source.');
    expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'plotly-render-error' }));
  });
});

describe('Plotly theme from design tokens (gate G5)', () => {
  it('builds the base layout and the theme relayout from the palette it is given', () => {
    for (const palette of [testPaletteA, testPaletteB]) {
      const base = createPlotlyBaseLayout(palette);
      expect(base.font).toMatchObject({ color: palette.text, family: palette.fontFamily });
      expect(base.xaxis).toMatchObject({ gridcolor: palette.border, color: palette.muted });

      const relayout = createPlotlyThemeRelayout(palette);
      expect(relayout).toMatchObject({ 'font.color': palette.text, 'font.family': palette.fontFamily, 'xaxis.gridcolor': palette.border, 'yaxis.gridcolor': palette.border });
    }
  });

  it('G6: the theme relayout writes no 3D scene keys (the partial bundle has no scene subplot)', () => {
    const keys = Object.keys(createPlotlyThemeRelayout(testPaletteA));
    expect(keys.filter((key) => key.startsWith('scene.'))).toEqual([]);
  });

  it('U3: a lesson axis title does not drop the themed grid color', () => {
    const source: PlotlySource = {
      sourceId: 's',
      plotId: 'p',
      data: [{ x: [0, 1], y: [0, 1], type: 'scatter' }],
      layout: { xaxis: { title: { text: 'x' } }, yaxis: { title: { text: 'y' }, range: [0, 2] } },
    };
    const layout = createPlotlyLayout(source, createContext([], { palette: testPaletteA }));

    expect(layout.xaxis).toMatchObject({ title: { text: 'x' }, gridcolor: testPaletteA.border, zerolinecolor: testPaletteA.border });
    expect(layout.yaxis).toMatchObject({ title: { text: 'y' }, range: [0, 2], gridcolor: testPaletteA.border });
  });

  it('U3: a lesson font keeps the themed color unless it sets one', () => {
    const source: PlotlySource = { sourceId: 's', plotId: 'p', data: [{ y: [1] }], layout: { font: { size: 16 } } };
    expect(createPlotlyLayout(source, createContext()).font).toMatchObject({ size: 16, color: testPaletteA.text });
  });

  it('U3: a title gets a top margin that fits it; no title keeps the small margin', () => {
    const titled: PlotlySource = { sourceId: 's', plotId: 'p', title: 'Title', data: [{ y: [1] }] };
    const untitled: PlotlySource = { sourceId: 's', plotId: 'p', data: [{ y: [1] }] };

    const withTitle = createPlotlyLayout(titled, createContext()) as { margin: { t: number }; font: { size: number } };
    const without = createPlotlyLayout(untitled, createContext()) as { margin: { t: number } };
    expect(withTitle.margin.t).toBeGreaterThanOrEqual(withTitle.font.size * 3);
    expect(without.margin.t).toBeLessThan(withTitle.margin.t);
  });

  it('puts the legend under the chart on a phone, unless the lesson placed it', () => {
    const source: PlotlySource = { sourceId: 's', plotId: 'p', data: [{ y: [1] }, { y: [2] }] };
    const phone = { ...createContext(), isMobile: true };

    expect(createPlotlyLayout(source, phone).legend).toMatchObject({ orientation: 'h' });
    expect(createPlotlyLayout({ ...source, layout: { legend: { x: 1 } } }, phone).legend).not.toHaveProperty('orientation');
    expect(createPlotlyLayout(source, createContext()).legend).not.toHaveProperty('orientation');
  });
});
