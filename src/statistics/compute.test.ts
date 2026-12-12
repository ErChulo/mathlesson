import { describe, expect, it } from 'vitest';
import { compute, defaultParams, parseParams, type StatConfig, type StatResult } from './compute';

const run = (config: Partial<StatConfig>) => compute({ op: 'summary', dist: 'normal', params: {}, data: '', ...config });
const value = (result: StatResult, label: string) => result.rows.find((row) => row[0] === label)?.[1];
const distribution = (dist: StatConfig['dist'], params: string) => run({ op: 'distribution', dist, params: parseParams(params) });

describe('statistics (v4.9.22 operations)', () => {
  it('describes a list of numbers', () => {
    const result = run({ data: '1, 2, 3, 5, 8, 13, 21' });

    expect(value(result, 'n')).toBe(7);
    expect(value(result, 'mean')).toBeCloseTo(7.571429, 6);
    expect(value(result, 'median')).toBe(5);
    expect(value(result, 'sample variance')).toBeCloseTo(51.952381, 6);
    expect(value(result, 'max')).toBe(21);
  });

  it.each([
    ['normal', 'mean=0, sd=1, x=1.96, p=0.975', 0.975002, 1.959964],
    ['exponential', 'mean=1, x=1, p=0.632', 0.632121, 0.999672],
    ['gamma', 'shape=2, scale=1, x=3, p=0.95', 0.800852, 4.743865],
  ] as const)('%s: cdf and quantile', (dist, params, cdf, quantile) => {
    const result = distribution(dist, params);

    expect(value(result, 'cdf')).toBeCloseTo(cdf, 5);
    expect(value(result, 'quantile')).toBeCloseTo(quantile, 4);
  });

  it.each([
    ['binomial', 'n=10, p=0.5, x=5', 0.246094, 0.623047],
    ['poisson', 'mean=100, x=100', 0.039861, 0.526562],
  ] as const)('%s: pmf and cdf', (dist, params, pmf, cdf) => {
    const result = distribution(dist, params);

    expect(value(result, 'pdf/pmf')).toBeCloseTo(pmf, 5);
    expect(value(result, 'cdf')).toBeCloseTo(cdf, 5);
    expect(value(result, 'quantile')).toBe('discrete');
    expect(result.plot?.[0].type).toBe('bar');
  });

  it('takes the other names for a parameter, and says which it did not use', () => {
    expect(value(distribution('exponential', 'λ=2'), 'interpreted')).toBe('Exponential λ = 2; mean = 0.5');
    expect(value(distribution('normal', 'mu=1, variance=4, colour=3'), 'interpreted')).toBe('Normal mean = 1, sd = 2');
    expect(value(distribution('normal', 'colour=3'), 'warning')).toBe('unused parameter(s): colour');
  });

  it.each(['normal', 'exponential', 'gamma', 'binomial', 'poisson'] as const)('simulates %s the same way for the same seed', (dist) => {
    const simulate = () => run({ op: 'simulation', dist, params: parseParams(`${defaultParams[dist]}, ${dist === 'binomial' ? 'samples' : 'n'}=500, seed=7`) });

    expect(simulate()).toEqual(simulate());
    expect(value(simulate(), 'n')).toBe(500);
    expect(Number.isFinite(value(simulate(), 'mean'))).toBe(true);
  });

  it('fits a line', () => {
    const result = run({ op: 'regression', data: '1,2\n2,4\n3,6' });

    expect(value(result, 'slope')).toBe(2);
    expect(value(result, 'R²')).toBe(1);
    expect(result.plot).toHaveLength(2);
  });

  it('builds a life table', () => {
    const result = run({ op: 'life-table', params: parseParams('age0=60, radix=1000'), data: '0.1, 0.5' });

    expect(result.columns).toEqual(['age', 'qx', 'lx', 'dx', 'px']);
    expect(result.rows).toEqual([
      [60, 0.1, 1000, 100, 0.9],
      [61, 0.5, 900, 450, 0.5],
      ['terminal', '', 450, '', ''],
    ]);
  });

  // A lesson supplies these; none may hang the page or print NaN.
  it.each<[string, Partial<StatConfig>]>([
    ['no data', {}],
    ['too few pairs', { op: 'regression', data: '1,2' }],
    ['identical x values', { op: 'regression', data: '1,2\n1,3' }],
    ['a negative sd', { op: 'distribution', params: { sd: -1 } }],
    ['a huge binomial', { op: 'distribution', dist: 'binomial', params: { n: 1e9 } }],
    ['a huge simulation', { op: 'simulation', dist: 'binomial', params: { n: 10000, seed: 1 } }],
    ['a huge x', { op: 'distribution', dist: 'poisson', params: { lambda: 3, x: 1e12 } }],
    ['too much data', { data: '1 '.repeat(100000) }],
    ['an unknown operation', { op: 'nope' as never }],
  ])('refuses %s', (_name, config) => {
    expect(() => run(config)).toThrow(/./);
  });
});
