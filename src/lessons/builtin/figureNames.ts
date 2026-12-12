/**
 * Which charts and tables each built-in lesson has. The data is in figures.ts, which loads with
 * the block that draws it (gate G6). figures.test.ts keeps the two in step.
 */
export const figureNames: Record<string, { plots: string[]; tables: string[] }> = {
  demo: { plots: ['demo-chart'], tables: ['demo-table-wrap'] },
  bayes: { plots: ['beta-plot', 'sequential-plot'], tables: [] },
  annuity: { plots: ['qx-plot'], tables: ['mortality-table-wrap'] },
  calculus: { plots: ['riemann-plot'], tables: [] },
};
