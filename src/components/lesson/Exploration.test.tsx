import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PlotlySource } from '../../renderers/plotly/plotlyAdapter';
import Exploration from './Exploration';

const plotted: PlotlySource[] = [];
vi.mock('../renderers/PlotlyBlock', () => ({
  PlotlyBlock: ({ source }: { source: PlotlySource }) => {
    plotted.push(source);
    return <div data-testid="plot" />;
  },
}));

const context = { sourceId: 'e', lessonId: 'l', sectionId: 's', theme: 'dark' as const, layoutKey: 'k' };
const params = '[{"id":"A","label":"Amplitude A","min":1,"max":3,"step":1,"value":1}]';
const ys = () => (plotted.at(-1)!.data[0] as { y: number[] }).y;

describe('exploration', () => {
  it('redraws the curve when a slider moves', () => {
    render(<Exploration attributes={{ 'data-explore': '2d', 'data-title': 'Line', 'data-params': params, 'data-fn': '(x,p) => p.A * x', 'data-xrange': '[0,1]' }} {...context} />);
    expect(screen.getByText('Line')).toBeInTheDocument();
    expect(ys().at(-1)).toBeCloseTo(1);
    // The caption names the chart; the chart must not draw the title a second time.
    expect(plotted.at(-1)!.layout).toMatchObject({ title: { text: '' } });

    fireEvent.change(screen.getByRole('slider', { name: /Amplitude A/ }), { target: { value: '3' } });

    expect(ys().at(-1)).toBeCloseTo(3);
    expect(screen.getByRole('status')).toHaveTextContent('3');
  });

  it('draws a surface that the arrow keys and dragging rotate', () => {
    const { container } = render(
      <Exploration attributes={{ 'data-explore': '3d', 'data-title': 'Saddle', 'data-params': params, 'data-fn': '(x,y,p) => p.A * x * y' }} {...context} />,
    );
    const surface = screen.getByRole('group', { name: /Saddle.*arrow keys/ });
    const shape = () => [...container.querySelectorAll('polygon')].map((p) => p.getAttribute('points')).join();
    expect(container.querySelectorAll('polygon').length).toBeGreaterThan(400);

    const first = shape();
    fireEvent.keyDown(surface, { key: 'ArrowLeft' });
    const turned = shape();
    expect(turned).not.toBe(first);

    // jsdom has no PointerEvent, so mouse events carry the coordinates under the pointer names.
    const pointer = (type: string, clientX: number, clientY: number) => fireEvent(surface, new MouseEvent(type, { clientX, clientY, bubbles: true }));
    pointer('pointerdown', 0, 0);
    pointer('pointermove', 80, 20);
    pointer('pointerup', 80, 20);
    expect(shape() === turned).toBe(false);
    expect(shape().includes('NaN')).toBe(false);
  });

  it('says so for a formula it cannot read', () => {
    render(<Exploration attributes={{ 'data-explore': '2d', 'data-title': 'Mine', 'data-fn': '(x) => alert(x)' }} {...context} />);

    expect(screen.getByRole('note')).toHaveTextContent('Mine');
    expect(screen.queryByTestId('plot')).not.toBeInTheDocument();
  });
});
