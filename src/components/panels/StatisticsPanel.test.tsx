import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StatisticsPanel from './StatisticsPanel';

vi.mock('../renderers/PlotlyBlock', () => ({ PlotlyBlock: () => <div data-testid="plot" /> }));

const choose = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const run = () => fireEvent.click(screen.getByRole('button', { name: 'Run' }));

describe('statistics panel', () => {
  it('shows a result table and a plot', () => {
    render(<StatisticsPanel theme="light" layoutKey="a" />);
    run();

    expect(screen.getByRole('row', { name: 'median 5' })).toBeInTheDocument();
    expect(screen.getByTestId('plot')).toBeInTheDocument();
  });

  it('offers the defaults of the chosen distribution, without overwriting what was typed', () => {
    render(<StatisticsPanel theme="light" layoutKey="a" />);
    choose('Distribution', 'gamma');
    expect(screen.getByLabelText('Parameters')).toHaveValue('shape=2, scale=1, x=3, p=0.95, n=1000, seed=123');

    choose('Parameters', 'shape=9');
    choose('Operation', 'distribution');
    expect(screen.getByLabelText('Parameters')).toHaveValue('shape=9');
  });

  it('loads an example and says what went wrong', () => {
    render(<StatisticsPanel theme="light" layoutKey="a" />);
    fireEvent.click(screen.getByRole('button', { name: 'Life table example' }));
    run();
    expect(screen.getByRole('columnheader', { name: 'lx' })).toBeInTheDocument();

    choose('Data', '');
    run();
    expect(screen.getByRole('status', { name: 'Result' })).toHaveTextContent('Enter qx values.');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it.each([
    ['normal', 'mean=2, variance=9', { mean: 2, sd: 3, variance: 9 }],
    ['poisson', 'mean=4', { lambda: 4, mean: 4, variance: 4, sd: 2 }],
    ['exponential', 'mean=4', { lambda: 0.25, mean: 4, rate: 0.25 }],
    ['binomial', 'n=10, p=0.3', { n: 10, prob: 0.3, p: 0.3, mean: 3, variance: 2.1 }],
    ['gamma', 'shape=2, scale=3', { shape: 2, scale: 3, rate: 1 / 3, mean: 6, variance: 18 }],
  ])('lists the normalized %s parameters in the raw result (v4.9.22)', (dist, typed, normalized) => {
    render(<StatisticsPanel theme="light" layoutKey="a" />);
    for (const op of ['distribution', 'simulation']) {
      choose('Operation', op);
      choose('Distribution', dist);
      choose('Parameters', typed);
      run();
      const listed = JSON.parse(screen.getByLabelText('Raw result').textContent!).normalizedParams;
      for (const [name, value] of Object.entries(normalized)) expect(listed[name]).toBeCloseTo(value, 10);
    }
  });

  it('shows the raw result under the table, with the parameters used (v4.9.22)', () => {
    render(<StatisticsPanel theme="light" layoutKey="a" />);
    choose('Operation', 'distribution');
    choose('Parameters', 'mean=2, sd=3');
    run();
    const raw = JSON.parse(screen.getByLabelText('Raw result').textContent!);
    expect(raw).toMatchObject({ operation: 'distribution', dist: 'normal', params: { mean: 2, sd: 3 } });
    expect(raw.result).toHaveProperty('cdf');

    choose('Operation', 'life-table');
    choose('Data', '0.1, 0.2');
    run();
    expect(JSON.parse(screen.getByLabelText('Raw result').textContent!).result[0]).toHaveProperty('lx');
  });
});
