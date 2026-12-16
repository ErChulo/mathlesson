// The v4.9.22 statistics operations (ADR-0024). A configuration comes from the panel or from a
// lesson's data attribute, so every size is bounded and nothing returns NaN.
import { jStat } from 'jstat';

export const operationNames = {
  summary: 'Descriptive statistics',
  distribution: 'Distribution PDF/CDF/quantile',
  simulation: 'Seeded simulation',
  regression: 'Simple linear regression',
  'life-table': 'Life table / survival',
} as const;
export const distributionNames = {
  normal: 'Normal',
  exponential: 'Exponential',
  gamma: 'Gamma',
  binomial: 'Binomial',
  poisson: 'Poisson',
} as const;

export type Operation = keyof typeof operationNames;
export type Distribution = keyof typeof distributionNames;
export type Params = Record<string, number | string>;
export type StatConfig = { op: Operation; dist: Distribution; params: Params; data: string };
export type Trace = { type: 'scatter' | 'bar'; mode?: string; name: string; x: number[]; y: number[] };
export type StatResult = { title: string; columns?: string[]; rows: Array<Array<string | number>>; plot?: Trace[]; normalizedParams?: Params };

export const defaultParams: Record<Distribution, string> = {
  normal: 'mean=0, sd=1, x=1.96, p=0.975, n=1000, seed=123',
  poisson: 'mean=100, x=100, n=1000, seed=123',
  exponential: 'mean=1, x=1, p=0.632, n=1000, seed=123',
  gamma: 'shape=2, scale=1, x=3, p=0.95, n=1000, seed=123',
  binomial: 'n=10, p=0.5, x=5, seed=123',
};

const MAX_TEXT = 100_000;
const MAX_VALUES = 10_000;
const MAX_AGES = 200;
const MAX_TRIALS = 10_000;
const MAX_DRAWS = 5_000_000;
const MAX_DISCRETE_X = 100_000;

export function parseParams(text: string): Params {
  const entries = text.split(/[;,]/).flatMap((part) => {
    const match = /^\s*([A-Za-z_λμσθαβτ]\w*|[λμσθαβτ]\w*)\s*=\s*(\S.*?)\s*$/.exec(part);
    if (!match) return [];
    const number = Number(match[2]);
    return [[match[1], Number.isFinite(number) ? number : match[2]] as const];
  });
  return Object.fromEntries(entries);
}

/** A configuration from a lesson. Throws when it is not one. */
export function readConfig(json: string): StatConfig {
  const value: unknown = JSON.parse(json);
  const source = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const params = typeof source.params === 'object' && source.params !== null ? source.params : {};
  return {
    op: (source.op ?? 'summary') as Operation,
    dist: (source.dist ?? 'normal') as Distribution,
    params: Object.fromEntries(Object.entries(params).filter(([, v]) => typeof v === 'number' || typeof v === 'string')) as Params,
    data: typeof source.data === 'string' ? source.data : '',
  };
}

const round = (x: number, places = 6) => Number(x.toFixed(places));
const mean = (a: number[]) => a.reduce((sum, x) => sum + x, 0) / a.length;
const variance = (a: number[]) => {
  const m = mean(a);
  return a.length > 1 ? a.reduce((sum, x) => sum + (x - m) ** 2, 0) / (a.length - 1) : 0;
};
const lowest = (a: number[]) => a.reduce((x, y) => Math.min(x, y));
const highest = (a: number[]) => a.reduce((x, y) => Math.max(x, y));

function numbers(text: string): number[] {
  const values = text.split(/[\s,;]+/).filter(Boolean).map(Number).filter(Number.isFinite);
  if (values.length > MAX_VALUES) throw new Error(`Use at most ${MAX_VALUES} values.`);
  return values;
}

function require_(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

type Model = {
  interpreted: string;
  /** The parameters under their standard names, as v4.9.22 listed them in the raw result. */
  normalized: Record<string, number>;
  unused: string[];
  discrete: boolean;
  density(x: number): number;
  cdf(x: number): number;
  quantile?(p: number): number;
  sample(random: () => number): number;
  /** The range the plot covers. */
  range: [number, number];
  /** Random numbers one sample costs. */
  cost: number;
};

const normalSample = (random: () => number, m: number, sd: number) =>
  m + sd * Math.sqrt(-2 * Math.log(Math.max(random(), 1e-12))) * Math.cos(2 * Math.PI * random());

/** Marsaglia and Tsang, so a gamma simulation repeats with its seed. */
function gammaSample(random: () => number, shape: number, scale: number): number {
  if (shape < 1) return gammaSample(random, shape + 1, scale) * Math.max(random(), 1e-12) ** (1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const z = normalSample(random, 0, 1);
    const v = (1 + c * z) ** 3;
    if (v > 0 && Math.log(Math.max(random(), 1e-12)) < 0.5 * z * z + d - d * v + d * Math.log(v)) return d * v * scale;
  }
}

/** Reads the parameters of a distribution under any of their names, as v4.9.22 did. */
function model(dist: Distribution, params: Params): Model {
  const used = new Set(['x', 'p', 'q', 'quantile', 'n', 'samples', 'seed', 'radix', 'age0']);
  const has = (...keys: string[]) => keys.some((key) => params[key] !== undefined);
  const read = (keys: string[], fallback: number) => {
    for (const key of keys) {
      if (params[key] === undefined) continue;
      used.add(key);
      const value = Number(params[key]);
      require_(Number.isFinite(value), `${key} must be a number.`);
      return value;
    }
    return fallback;
  };
  const positive = (value: number, name: string) => {
    require_(value > 0 && Number.isFinite(value), `${name} must be greater than 0.`);
    return value;
  };
  const MEAN = ['mean', 'mu', 'μ'];
  const done = (rest: Omit<Model, 'unused'>): Model => ({
    ...rest,
    unused: Object.keys(params).filter((key) => !used.has(key) && !key.startsWith('_')),
  });

  if (dist === 'normal') {
    const m = read(MEAN, 0);
    const sd = positive(
      has('precision', 'tau', 'τ')
        ? 1 / Math.sqrt(read(['precision', 'tau', 'τ'], 1))
        : has('variance', 'var')
          ? Math.sqrt(read(['variance', 'var'], 1))
          : read(['sd', 'sigma', 'σ'], 1),
      'sd',
    );
    return done({
      interpreted: `Normal mean = ${m}, sd = ${sd}`,
      normalized: { mean: m, sd, variance: sd * sd },
      discrete: false,
      density: (x) => jStat.normal.pdf(x, m, sd),
      cdf: (x) => jStat.normal.cdf(x, m, sd),
      quantile: (p) => jStat.normal.inv(p, m, sd),
      sample: (random) => normalSample(random, m, sd),
      range: [m - 4 * sd, m + 4 * sd],
      cost: 2,
    });
  }
  if (dist === 'exponential') {
    const lambda = positive(
      has(...MEAN) ? 1 / read(MEAN, 1) : has('scale', 'theta', 'θ') ? 1 / read(['scale', 'theta', 'θ'], 1) : read(['lambda', 'λ', 'rate'], 1),
      'lambda',
    );
    return done({
      interpreted: `Exponential λ = ${round(lambda)}; mean = ${round(1 / lambda)}`,
      normalized: { lambda, mean: 1 / lambda, rate: lambda },
      discrete: false,
      density: (x) => jStat.exponential.pdf(x, lambda),
      cdf: (x) => jStat.exponential.cdf(x, lambda),
      quantile: (p) => jStat.exponential.inv(p, lambda),
      sample: (random) => -Math.log(Math.max(random(), 1e-12)) / lambda,
      range: [0, 6 / lambda],
      cost: 1,
    });
  }
  if (dist === 'gamma') {
    let shape: number;
    let scale: number;
    if (has(...MEAN) && has('variance', 'var', 'sd', 'sigma', 'σ')) {
      const m = read(MEAN, 2);
      const spread = has('variance', 'var') ? read(['variance', 'var'], 1) : read(['sd', 'sigma', 'σ'], 1) ** 2;
      shape = m ** 2 / spread;
      scale = spread / m;
    } else {
      shape = read(['shape', 'alpha', 'α', 'k'], 2);
      if (has(...MEAN)) scale = read(MEAN, shape) / shape;
      else if (has('rate', 'beta', 'β')) scale = 1 / read(['rate', 'beta', 'β'], 1);
      else scale = read(['scale', 'theta', 'θ'], 1);
    }
    positive(shape, 'shape');
    positive(scale, 'scale');
    return done({
      interpreted: `Gamma shape = ${round(shape)}, scale = ${round(scale)}; mean = ${round(shape * scale)}`,
      normalized: { shape, scale, rate: 1 / scale, mean: shape * scale, variance: shape * scale * scale },
      discrete: false,
      density: (x) => jStat.gamma.pdf(x, shape, scale),
      cdf: (x) => (x <= 0 ? 0 : jStat.gamma.cdf(x, shape, scale)),
      quantile: (p) => jStat.gamma.inv(p, shape, scale),
      sample: (random) => gammaSample(random, shape, scale),
      range: [0, shape * scale * 4],
      cost: 4,
    });
  }
  if (dist === 'binomial') {
    const trials = Math.round(read(['n', 'trials', 'size'], 10));
    require_(trials >= 1 && trials <= MAX_TRIALS, `n must be between 1 and ${MAX_TRIALS}.`);
    const probability = Math.max(0, Math.min(1, has(...MEAN) ? read(MEAN, trials / 2) / trials : read(['prob', 'probability', 'p'], 0.5)));
    return done({
      interpreted: `Binomial n = ${trials}, p = ${round(probability)}; mean = ${round(trials * probability)}`,
      normalized: { n: trials, prob: probability, p: probability, mean: trials * probability, variance: trials * probability * (1 - probability) },
      discrete: true,
      density: (k) => (k < 0 || k > trials ? 0 : jStat.binomial.pdf(k, trials, probability)),
      cdf: (k) => (k < 0 ? 0 : k >= trials ? 1 : jStat.binomial.cdf(k, trials, probability)),
      sample: (random) => {
        let successes = 0;
        for (let i = 0; i < trials; i += 1) if (random() < probability) successes += 1;
        return successes;
      },
      range: [0, trials],
      cost: trials,
    });
  }
  if (dist === 'poisson') {
    const lambda = positive(read(['lambda', 'λ', ...MEAN], 3), 'lambda');
    require_(lambda <= MAX_TRIALS, `lambda must be at most ${MAX_TRIALS}.`);
    const spread = 4 * Math.sqrt(lambda);
    return done({
      interpreted: `Poisson λ = ${lambda}; E[X] = ${lambda}; SD = ${round(Math.sqrt(lambda))}`,
      normalized: { lambda, mean: lambda, variance: lambda, sd: Math.sqrt(lambda) },
      discrete: true,
      density: (k) => (k < 0 ? 0 : jStat.poisson.pdf(k, lambda)),
      cdf: (k) => (k < 0 ? 0 : jStat.poisson.cdf(k, lambda)),
      sample: (random) => {
        if (lambda > 60) return Math.max(0, Math.round(normalSample(random, lambda, Math.sqrt(lambda))));
        const limit = Math.exp(-lambda);
        let k = 0;
        let product = random();
        while (product > limit) {
          k += 1;
          product *= random();
        }
        return k;
      },
      range: [Math.max(0, Math.floor(lambda - spread)), Math.ceil(lambda + spread) + 2],
      cost: Math.min(lambda, 60) + 1,
    });
  }
  throw new Error('Unknown distribution.');
}

/** The same numbers for the same seed, as v4.9.22 generated them. */
function seeded(seed: number): () => number {
  let state = (seed || 123456789) >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** The shipped Plotly bundle has no histogram trace, so the bins are counted here. */
function histogram(values: number[]): Trace[] {
  const low = lowest(values);
  const bins = Math.min(30, Math.ceil(Math.sqrt(values.length)));
  const width = (highest(values) - low) / bins || 1;
  const y = Array.from({ length: bins }, () => 0);
  for (const value of values) y[Math.min(bins - 1, Math.floor((value - low) / width))] += 1;
  return [{ type: 'bar', name: 'count', x: y.map((_, i) => round(low + (i + 0.5) * width)), y }];
}

function density(dist: Distribution, m: Model): Trace[] {
  const [low, high] = m.range;
  const x = m.discrete
    ? Array.from({ length: Math.min(high - low + 1, 1000) }, (_, i) => low + i)
    : Array.from({ length: 81 }, (_, i) => low + ((high - low) * i) / 80);
  const y = x.map((at) => {
    const value = m.density(at);
    return Number.isFinite(value) ? value : 0;
  });
  return [m.discrete ? { type: 'bar', name: dist, x, y } : { type: 'scatter', mode: 'lines', name: dist, x, y }];
}

const warnings = (m: Model) => (m.unused.length ? [['warning', `unused parameter(s): ${m.unused.join(', ')}`]] : []);

export function compute({ op, dist, params, data }: StatConfig): StatResult {
  require_(Object.hasOwn(operationNames, op), 'Unknown statistics operation.');
  require_(data.length <= MAX_TEXT, 'That is too much data.');
  const title = operationNames[op];

  if (op === 'summary') {
    const values = numbers(data);
    require_(values.length > 0, 'Enter numeric data.');
    const sorted = [...values].sort((a, b) => a - b);
    const half = (sorted.length - 1) / 2;
    const rows = [
      ['n', values.length],
      ['mean', round(mean(values))],
      ['median', round((sorted[Math.floor(half)] + sorted[Math.ceil(half)]) / 2)],
      ['sample variance', round(variance(values))],
      ['sample sd', round(Math.sqrt(variance(values)))],
      ['min', sorted[0]],
      ['max', sorted[sorted.length - 1]],
    ];
    return { title, rows, plot: histogram(values) };
  }

  if (op === 'regression') {
    const pairs = data
      .split(/[\n;]+/)
      .map((row) => numbers(row))
      .filter((row) => row.length >= 2);
    require_(pairs.length >= 2, 'Enter at least two x,y pairs.');
    const x = pairs.map((pair) => pair[0]);
    const y = pairs.map((pair) => pair[1]);
    const mx = mean(x);
    const my = mean(y);
    const sxx = x.reduce((sum, v) => sum + (v - mx) ** 2, 0);
    const syy = y.reduce((sum, v) => sum + (v - my) ** 2, 0);
    const sxy = x.reduce((sum, v, i) => sum + (v - mx) * (y[i] - my), 0);
    require_(sxx > 0, 'The x values must not all be the same.');
    const slope = sxy / sxx;
    const intercept = my - slope * mx;
    const ends = [lowest(x), highest(x)];
    return {
      title,
      rows: [
        ['n', pairs.length],
        ['intercept', round(intercept)],
        ['slope', round(slope)],
        // A flat line through equal y values explains all of them.
        ['R²', syy > 0 ? round(sxy ** 2 / (sxx * syy)) : 1],
        ['model', `y = ${round(intercept)} + ${round(slope)} x`],
      ],
      plot: [
        { type: 'scatter', mode: 'markers', name: 'data', x, y },
        { type: 'scatter', mode: 'lines', name: 'fit', x: ends, y: ends.map((v) => intercept + slope * v) },
      ],
    };
  }

  if (op === 'life-table') {
    const qx = numbers(data);
    require_(qx.length > 0, 'Enter qx values.');
    require_(qx.length <= MAX_AGES, `Use at most ${MAX_AGES} ages.`);
    const radix = Number(params.radix ?? 100000);
    const age0 = Number(params.age0 ?? 0);
    require_(Number.isFinite(radix) && Number.isFinite(age0) && radix > 0, 'radix and age0 must be numbers, radix above 0.');
    let alive = radix;
    const rows: Array<Array<string | number>> = [];
    const x: number[] = [];
    const y: number[] = [];
    qx.forEach((value, i) => {
      const q = Math.max(0, Math.min(1, value));
      const deaths = alive * q;
      rows.push([age0 + i, round(q), round(alive, 2), round(deaths, 2), round(1 - q)]);
      x.push(age0 + i);
      y.push(alive);
      alive -= deaths;
    });
    rows.push(['terminal', '', round(alive, 2), '', '']);
    return { title, columns: ['age', 'qx', 'lx', 'dx', 'px'], rows, plot: [{ type: 'scatter', mode: 'lines+markers', name: 'lx', x, y }] };
  }

  const m = model(dist, params);

  if (op === 'distribution') {
    const given = Number(params.x ?? 0);
    require_(Number.isFinite(given), 'x must be a number.');
    const x = m.discrete ? Math.round(given) : given;
    require_(!m.discrete || Math.abs(x) <= MAX_DISCRETE_X, `x must be at most ${MAX_DISCRETE_X}.`);
    const p = Number(params.quantile ?? params.q ?? (m.discrete ? 0.5 : (params.p ?? 0.5)));
    require_(p >= 0 && p <= 1, 'The quantile p must be between 0 and 1.');
    const quantile = m.quantile ? m.quantile(p) : 'discrete';
    return {
      title,
      normalizedParams: { ...params, ...m.normalized },
      rows: [
        ['distribution', dist],
        ['interpreted', m.interpreted],
        ['x', given],
        ['pdf/pmf', round(m.density(x))],
        ['cdf', round(m.cdf(x))],
        ['quantile p', p],
        ['quantile', typeof quantile === 'number' ? round(quantile) : quantile],
        ...warnings(m),
      ],
      plot: density(dist, m),
    };
  }

  // For the binomial, n is the number of trials; samples then come from "samples", or 1000.
  const wanted = Number(params.samples ?? (dist === 'binomial' ? 1000 : (params.n ?? 1000)));
  require_(Number.isFinite(wanted), 'n must be a number.');
  const n = Math.max(1, Math.min(MAX_VALUES, Math.round(wanted)));
  require_(n * m.cost <= MAX_DRAWS, 'That simulation is too large. Use fewer samples or trials.');
  const seed = Number(params.seed ?? 123);
  const random = seeded(seed);
  const values = Array.from({ length: n }, () => m.sample(random));
  return {
    title,
    normalizedParams: { ...params, ...m.normalized },
    rows: [
      ['distribution', dist],
      ['interpreted', m.interpreted],
      ['n', n],
      ['seed', seed],
      ['mean', round(mean(values))],
      ['sample sd', round(Math.sqrt(variance(values)))],
      ['min', round(lowest(values))],
      ['max', round(highest(values))],
      ...warnings(m),
    ],
    plot: histogram(values),
  };
}
