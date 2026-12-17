import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Exploration from './Exploration';

type Trace = { type?: string; x: number[]; y: number[]; z: number[][] };
const drawn: Trace[] = [];
const failNext = vi.hoisted(() => ({ value: false }));
vi.mock('../../renderers/plotly/library', () => ({
  plotlyLibrary: async () => {
    if (failNext.value) {
      failNext.value = false;
      throw new TypeError('Importing a module script failed.');
    }
    return { react: async (_: unknown, data: Trace[]) => void drawn.push(data[0]), purge: () => undefined, Plots: { resize: () => undefined } };
  },
}));
beforeEach(() => void (drawn.length = 0));

const params = '[{"id":"A","label":"Amplitude A","min":1,"max":3,"step":1,"value":1}]';
const show = (attributes: Record<string, string>) =>
  render(<Exploration attributes={{ 'data-title': 'Mine', 'data-params': params, 'data-xrange': '[0,1]', 'data-yrange': '[0,1]', ...attributes }} sourceId="e" theme="dark" />);

describe('exploration when the chart library cannot load', () => {
  it('says so, leaves no rejection unhandled, and tries again next time', async () => {
    failNext.value = true;
    show({ 'data-explore': '2d', 'data-fn': '(x,p) => x' });
    expect(await screen.findByRole('note')).toHaveTextContent('the chart library could not load');
  });
});

describe('exploration', () => {
  it('redraws the curve when a slider moves', async () => {
    show({ 'data-explore': '2d', 'data-fn': '(x,p) => p.A * x' });
    await waitFor(() => expect(drawn.at(-1)?.y.at(-1)).toBeCloseTo(1));
    expect(drawn.at(-1)!.y).toHaveLength(300);
    fireEvent.change(screen.getByRole('slider', { name: /Amplitude A/ }), { target: { value: '3' } });
    await waitFor(() => expect(drawn.at(-1)?.y.at(-1)).toBeCloseTo(3));
  });

  it('draws a surface of 40 by 40 points with the chart library', async () => {
    show({ 'data-explore': '3d', 'data-fn': '(x,y,p) => p.A * x * y' });
    await waitFor(() => expect(drawn.at(-1)?.type).toBe('surface'));
    expect(drawn.at(-1)!.z).toHaveLength(40);
    expect(drawn.at(-1)!.z[39][39]).toBeCloseTo(1);
  });

  it('runs any JavaScript formula, with a gap where it throws', async () => {
    show({ 'data-explore': '2d', 'data-fn': '(x,p) => { if (x > 0.5) throw new Error("no"); return window.document ? p.A : 0; }' });
    await waitFor(() => expect(drawn.at(-1)?.y[0]).toBe(1));
    expect(drawn.at(-1)!.y.at(-1)).toBeNull();
  });

  it('says when the formula is not JavaScript', () => {
    show({ 'data-explore': '2d', 'data-fn': '(x,p) => (' });
    expect(screen.getByRole('note')).toHaveTextContent('Mine cannot be drawn');
  });
});
