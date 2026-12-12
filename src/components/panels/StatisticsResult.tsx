// The table and plot of one statistics result, for the panel and for lesson blocks.
import { useMemo } from 'react';
import type { StatResult } from '../../statistics/compute';
import { PlotlyBlock } from '../renderers/PlotlyBlock';

export type PlotContext = { lessonId: string; sectionId: string; theme: 'light' | 'dark'; layoutKey: string };

export function StatisticsResult({ result, sourceId, ...context }: { result: StatResult; sourceId: string } & PlotContext) {
  const source = useMemo(() => {
    if (!result.plot) return null;
    const style = getComputedStyle(document.documentElement);
    const color = (name: string) => style.getPropertyValue(name).trim();
    const colors = [color('--color-accent'), color('--color-text-muted')];
    return {
      sourceId,
      plotId: sourceId,
      title: result.title,
      height: 260,
      data: result.plot.map((trace, i) => ({ ...trace, marker: { color: colors[i] }, line: { color: colors[i] } })),
      layout: { title: { text: '' }, showlegend: result.plot.length > 1, legend: { orientation: 'h', y: 1.15 }, margin: { t: 24, b: 40, l: 56, r: 12 } },
      config: { displayModeBar: false, responsive: true },
    };
    // The theme is part of the source: the traces take its colors.
  }, [result, sourceId, context.theme]);

  return (
    <>
      <div className="table-scroll tool-table" role="region" aria-label={`${result.title} table`} tabIndex={0}>
        <table>
          <caption>{result.title}</caption>
          {result.columns ? (
            <thead>
              <tr>
                {result.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {result.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) =>
                  j === 0 && !result.columns ? (
                    <th key={j} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={j}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {source ? <PlotlyBlock source={source} {...context} /> : null}
    </>
  );
}
