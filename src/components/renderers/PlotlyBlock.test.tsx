import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createPlotlyAdapter,
  type PlotlyRenderer,
  type PlotlySource,
} from '../../renderers/plotly/plotlyAdapter';
import { tokenPalettes } from '../../test/palettes';
import { PlotlyBlock } from './PlotlyBlock';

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

const source: PlotlySource = {
  sourceId: 'test-plotly',
  plotId: 'test-plotly-chart',
  title: 'Test Plotly chart',
  height: 280,
  data: [{ x: [0, 1, 2], y: [0, 1, 4], type: 'scatter' }],
};

describe('PlotlyBlock', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mounts a Plotly chart without exposing source metadata on the DOM host', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const { container } = render(
      <PlotlyBlock adapter={adapter} layoutKey="expanded:false" lessonId="demo" sectionId="plotly-renderer" source={source} theme="dark" />,
    );

    await waitFor(() => expect(renderer.newPlot).toHaveBeenCalledTimes(1));
    expect(container.querySelector('[data-source-id="test-plotly"]')).not.toHaveAttribute('data-source-plotly');
    expect(container.querySelector('.plotly-frame')).toHaveAttribute('data-renderer-adapter', 'plotly');
  });

  it('redraws to fit when its box changes size, as when the notes page slides', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
    let changed = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          changed = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const renderer = createFakeRenderer();
    render(<PlotlyBlock adapter={createPlotlyAdapter(renderer)} layoutKey="expanded:false" lessonId="demo" sectionId="plotly-renderer" source={source} theme="dark" />);
    await waitFor(() => expect(renderer.newPlot).toHaveBeenCalledTimes(1));

    vi.mocked(renderer.Plots.resize).mockClear();
    act(() => changed());
    expect(renderer.Plots.resize).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('updates source changes through the adapter update path', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    const { rerender } = render(
      <PlotlyBlock adapter={adapter} layoutKey="expanded:false" lessonId="demo" sectionId="plotly-renderer" source={source} theme="dark" />,
    );
    await waitFor(() => expect(renderer.newPlot).toHaveBeenCalledTimes(1));

    const nextSource = { ...source, data: [{ x: [0, 1], y: [2, 3], type: 'bar' }] };
    rerender(
      <PlotlyBlock adapter={adapter} layoutKey="expanded:false" lessonId="demo" sectionId="plotly-renderer" source={nextSource} theme="dark" />,
    );

    await waitFor(() => expect(renderer.react).toHaveBeenCalledTimes(1));
  });

  it('renders validation diagnostics and preserves invalid source metadata', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
    const adapter = createPlotlyAdapter(createFakeRenderer());
    const invalidSource = { ...source, data: [] };
    const { container } = render(
      <PlotlyBlock
        adapter={adapter}
        layoutKey="expanded:false"
        lessonId="demo"
        sectionId="plotly-renderer"
        source={invalidSource}
        theme="dark"
      />,
    );

    expect(await screen.findByRole('status')).toHaveTextContent('Plotly source must include at least one trace.');
    expect(container.querySelector('[data-source-id="test-plotly"]')).not.toHaveAttribute('data-source-plotly');
  });
});

describe('PlotlyBlock theme (gate G5)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.removeAttribute('data-theme');
  });

  it('a theme toggle re-renders the chart with the token palette of the new theme', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640);
    const renderer = createFakeRenderer();
    const adapter = createPlotlyAdapter(renderer);
    document.documentElement.dataset.theme = 'dark';
    const { rerender } = render(
      <PlotlyBlock adapter={adapter} layoutKey="expanded:false" lessonId="demo" sectionId="plotly-renderer" source={source} theme="dark" />,
    );
    await waitFor(() => expect(renderer.newPlot).toHaveBeenCalledTimes(1));
    const firstLayout = vi.mocked(renderer.newPlot).mock.calls[0][2] as { font: { color: string }; xaxis: { gridcolor: string } };
    expect(firstLayout.font.color).toBe(tokenPalettes.dark.text);
    expect(firstLayout.xaxis.gridcolor).toBe(tokenPalettes.dark.border);
    // Let the mount promise settle, as it has long before a person can toggle the theme.
    await act(async () => undefined);

    document.documentElement.dataset.theme = 'light';
    rerender(<PlotlyBlock adapter={adapter} layoutKey="expanded:false" lessonId="demo" sectionId="plotly-renderer" source={source} theme="light" />);

    // A theme change re-creates the chart (the unmount effect depends on theme).
    await waitFor(() => expect(renderer.newPlot).toHaveBeenCalledTimes(2));
    const nextLayout = vi.mocked(renderer.newPlot).mock.calls[1][2] as { font: { color: string }; xaxis: { gridcolor: string } };
    expect(nextLayout.font.color).toBe(tokenPalettes.light.text);
    expect(nextLayout.xaxis.gridcolor).toBe(tokenPalettes.light.border);
  });
});

it('names the chart on an element that may have a name (axe aria-prohibited-attr)', () => {
  const { container } = render(<PlotlyBlock source={{ sourceId: 'n', plotId: 'n', title: 'Named', data: [{ x: [1], y: [1], type: 'scatter' }] }} lessonId="l" sectionId="s" theme="dark" layoutKey="k" />);

  expect(container.querySelector('.plotly-frame')).toHaveAttribute('role', 'group');
});
