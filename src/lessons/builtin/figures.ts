// The plots and tables of the built-in lessons. v4.9.22 built them with functions in LESSONS;
// these are app code producing data, never lesson-supplied code (ADR-0010).
import type { PlotlySource } from '../../renderers/plotly/plotlyAdapter';

export type LessonTable = { caption?: string; columns: string[]; rows: string[][] };

export type LessonFigures = {
  plots?: Record<string, PlotlySource>;
  tables?: Record<string, LessonTable>;
};

const range = (length: number, at: (i: number) => number) => Array.from({ length }, (_, i) => at(i));
const unit = range(300, (i) => i / 299);

/** Unnormalized Beta density, 0 at the ends as in v4.9.22. */
const beta = (a: number, b: number) => (x: number) => (x <= 0 || x >= 1 ? 0 : x ** (a - 1) * (1 - x) ** (b - 1));

function plot(plotId: string, height: number, title: string, x: string, y: string, data: PlotlySource['data'], extra = {}): PlotlySource {
  return {
    sourceId: plotId,
    plotId,
    title,
    height,
    data,
    layout: { xaxis: { title: x }, yaxis: { title: y }, ...extra },
    config: { displayModeBar: false, responsive: true },
  };
}

const line = (x: Array<number | string>, y: number[], name: string, color: string, width = 2, dash = 'solid') => ({
  x,
  y,
  name,
  type: 'scatter',
  mode: 'lines',
  line: { color, width, dash },
});

function demoChart(): PlotlySource {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const city = (name: string, y: number[], color: string) => ({ ...line(months, y, name, color), mode: 'lines+markers', marker: { size: 5 } });
  return plot('demo-chart', 320, 'Monthly temperature, two cities', 'Month', 'Temp (°F)', [
    city('City A (North)', [34, 38, 48, 58, 68, 76, 80, 78, 70, 59, 47, 37], '#5ecbff'),
    city('City B (South)', [55, 58, 63, 68, 74, 80, 85, 84, 79, 70, 61, 55], '#fbbf24'),
  ]);
}

function betaPlot(): PlotlySource {
  // v4.9.22 normalized with a 300-point sum, not an integral. Kept, so the curves match.
  const normalized = (a: number, b: number) => {
    const total = unit.reduce((sum, x) => sum + beta(a, b)(x), 0) || 1;
    return unit.map((x) => beta(a, b)(x) / total);
  };
  const posterior = normalized(8, 4);
  const likelihood = unit.map((x) => x ** 7 * (1 - x) ** 3);
  const scale = Math.max(...posterior) / Math.max(...likelihood);
  return plot('beta-plot', 280, 'Beta–Binomial update', 'p', 'density', [
    line(unit, normalized(1, 1), 'Prior Beta(1,1)', '#64748b', 2, 'dot'),
    line(unit, likelihood.map((v) => v * scale), 'Likelihood (scaled)', '#fbbf24', 2, 'dash'),
    line(unit, posterior, 'Posterior Beta(8,4)', '#5ecbff', 2.5),
  ]);
}

function sequentialPlot(): PlotlySource {
  const stages: Array<[number, number, string]> = [[1, 1, '#64748b'], [2, 1, '#a78bfa'], [2, 2, '#34d399'], [5, 2, '#5ecbff']];
  return plot('sequential-plot', 240, 'Sequential updating', 'p', 'density', stages.map(([a, b, color], i) => {
    const total = unit.reduce((sum, x) => sum + beta(a, b)(x) / 300, 0) || 1;
    return line(unit, unit.map((x) => beta(a, b)(x) / total), `Beta(${a},${b})`, color, i === 3 ? 2.5 : 1.5, i === 3 ? 'solid' : 'dot');
  }));
}

function qxPlot(): PlotlySource {
  const ages = range(51, (i) => 30 + i);
  const qx = ages.map((age) => 0.00022 * Math.exp(0.096 * (age - 30)));
  return plot('qx-plot', 260, 'Mortality rate by age', 'Age x', 'q_x', [
    { ...line(ages, qx, 'q_x', '#a78bfa'), fill: 'tozeroy', fillcolor: 'rgba(167,139,250,.1)' },
  ]);
}

function riemannPlot(): PlotlySource {
  const xs = range(300, (i) => (i * Math.PI) / 299);
  const bars = 8;
  const dx = Math.PI / bars;
  const mids = range(bars, (i) => i * dx + dx / 2);
  return plot('riemann-plot', 280, 'Riemann sum of sin(x)', 'x', 'f(x)', [
    line(xs, xs.map(Math.sin), 'sin(x)', '#5ecbff', 2.5),
    {
      type: 'bar',
      name: 'Riemann bars',
      x: mids,
      y: mids.map(Math.sin),
      width: Array<number>(bars).fill(dx * 0.92),
      marker: { color: 'rgba(251,191,36,.35)', line: { color: '#fbbf24', width: 1 } },
    },
  ], { bargap: 0 });
}

function examTable(): LessonTable {
  const raw = [
    { dept: 'Math', score: 88, students: 32 },
    { dept: 'Math', score: 91, students: 28 },
    { dept: 'Stats', score: 79, students: 45 },
    { dept: 'Stats', score: 83, students: 40 },
    { dept: 'CS', score: 94, students: 55 },
    { dept: 'CS', score: 90, students: 50 },
  ];
  const rows = [...new Set(raw.map((r) => r.dept))].sort().map((dept) => {
    const group = raw.filter((r) => r.dept === dept);
    const scores = group.map((r) => r.score);
    const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
    const figures = [total(group.map((r) => r.students)), total(scores) / scores.length, Math.max(...scores)];
    return [dept, ...figures.map((figure) => figure.toFixed(2))];
  });
  return { caption: 'Exam Results by Department — Arquero Group-by', columns: ['dept', 'n', 'avg_score', 'max_score'], rows };
}

function mortalityTable(): LessonTable {
  const qx = [0.0068, 0.0075, 0.0083, 0.0093, 0.0105, 0.0118, 0.0134, 0.0153, 0.0175, 0.02, 0.023];
  let survival = 1;
  const rows = qx.map((q, i) => {
    const row = [String(55 + i), q.toFixed(4), (1 - q).toFixed(4), survival.toFixed(4)];
    survival *= 1 - q;
    return row;
  });
  return { columns: ['Age', 'q_x', 'p_x', 'ₜp₅₅'], rows };
}

export const builtinFigures: Record<string, LessonFigures> = {
  demo: { plots: { 'demo-chart': demoChart() }, tables: { 'demo-table-wrap': examTable() } },
  bayes: { plots: { 'beta-plot': betaPlot(), 'sequential-plot': sequentialPlot() } },
  annuity: { plots: { 'qx-plot': qxPlot() }, tables: { 'mortality-table-wrap': mortalityTable() } },
  calculus: { plots: { 'riemann-plot': riemannPlot() } },
};
