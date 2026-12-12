import { describe, expect, it } from 'vitest';
import { findUnsupportedPlotlyFeatures } from '../../renderers/plotly/plotlyAdapter';
import { figureNames } from './figureNames';
import { builtinFigures } from './figures';

const plots = Object.values(builtinFigures).flatMap((figures) => Object.values(figures.plots ?? {}));
const column = (rows: string[][], index: number) => rows.map((row) => row[index]);

describe('built-in figures (the legacy plot and table functions, as data)', () => {
  it('has the five legacy plots, all drawable by the shipped bundle', () => {
    expect(plots.map((plot) => plot.plotId)).toEqual(['demo-chart', 'beta-plot', 'sequential-plot', 'qx-plot', 'riemann-plot']);
    for (const plot of plots) expect(findUnsupportedPlotlyFeatures(plot)).toEqual([]);
  });

  it('computes the demo table that Arquero computed: group by department', () => {
    const table = builtinFigures.demo.tables!['demo-table-wrap'];

    expect(table.columns).toEqual(['dept', 'n', 'avg_score', 'max_score']);
    expect(table.rows).toEqual([
      ['CS', '105', '92', '94'],
      ['Math', '60', '89.5', '91'],
      ['Stats', '85', '81', '83'],
    ]);
  });

  it('computes the mortality table with the legacy survival product', () => {
    const { rows } = builtinFigures.annuity.tables!['mortality-table-wrap'];

    expect(rows).toHaveLength(11);
    expect(rows[0]).toEqual(['55', '0.0068', '0.9932', '1.0000']);
    expect(rows[1][3]).toBe('0.9932');
    expect(column(rows, 0).at(-1)).toBe('65');
  });
});

describe('figure names', () => {
  it('lists exactly the figures there are', () => {
    const names = Object.entries(builtinFigures).map(([key, { plots, tables }]) => [key, { plots: Object.keys(plots ?? {}), tables: Object.keys(tables ?? {}) }]);

    expect(figureNames).toEqual(Object.fromEntries(names));
  });
});
