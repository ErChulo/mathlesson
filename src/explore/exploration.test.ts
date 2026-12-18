import { describe, expect, it } from 'vitest';
import { builtinLessons } from '../lessons/builtin';
import { readExploration } from './exploration';

const demo = new DOMParser().parseFromString(builtinLessons.demo.sections[0].content, 'text/html');
const attributes = (element: Element) => Object.fromEntries([...element.attributes].map((a) => [a.name, a.value]));
const builtin = (kind: string) => readExploration(attributes(demo.querySelector(`[data-explore="${kind}"]`)!))!;
const one = (fn: string, extra: Record<string, string> = {}) =>
  readExploration({ 'data-explore': '2d', 'data-fn': fn, 'data-params': '[{"id":"amp","label":"A","min":0,"max":9,"step":1,"value":2}]', ...extra });

describe('readExploration (v4.9.22 initExploreWidgets)', () => {
  it('reads the demo sine wave and evaluates it as written', () => {
    const wave = builtin('2d');

    expect(wave.params.map((p) => p.id)).toEqual(['A', 'f', 'phi']);
    expect(wave.xrange).toEqual([-2, 2]);
    expect(wave.evaluate(0.3, 0, { A: 2, f: 1.5, phi: 1 })).toBeCloseTo(2 * Math.sin(2 * Math.PI * 1.5 * 0.3 + 1), 10);
  });

  it('reads the demo surface', () => {
    const surface = builtin('3d');

    expect(surface.kind).toBe('3d');
    expect(surface.yrange).toEqual([-3, 3]);
    expect(surface.evaluate(1, 2, { A: 3, f: 2 })).toBeCloseTo(3 * Math.sin(2) * Math.cos(4), 10);
  });

  it.each([
    ['(x,p) => p.amp * x ** 2', 18],
    ['(x,p) => Math.sqrt(x*x) + Math.log(Math.E)', 4],
    ['(x, p) => -Math.cos(Math.PI) * p.amp + Math.exp(0)', 3],
  ])('understands %s', (fn, at3) => {
    expect(one(fn)!.evaluate(3, 0, { amp: 2 })).toBeCloseTo(at3, 10);
  });

  it.each([
    ['function (x) { return x }', 3],
    ['(x,p) => { const a = p.amp; return a * x }', 6],
    ['(x,p) => Math.pow(x, 2)', 9],
  ])('runs %s as JavaScript', (fn, at3) => {
    expect(one(fn)!.evaluate(3, 0, { amp: 2 })).toBe(at3);
  });

  it('reads a widget without running its formula', () => {
    one('(x,p) => window.__ran = 1');
    expect((window as unknown as { __ran?: number }).__ran).toBeUndefined();
  });

  it.each(['(x,p) => (', 'const a = 1'])('does not take %s, which is not JavaScript', (fn) => {
    expect(one(fn)).toBeNull();
  });

  it.each([
    ['broken params', { 'data-params': '[' }],
    ['a parameter without numbers', { 'data-params': '[{"id":"a","min":"x"}]' }],
    ['an unsafe parameter id', { 'data-params': '[{"id":"a b","min":0,"max":1,"step":1,"value":0}]' }],
    ['an empty range', { 'data-xrange': '[1,1]' }],
    ['another kind', { 'data-explore': '4d' }],
  ])('does not take %s', (_, extra) => {
    expect(one('(x,p) => x', extra as Record<string, string>)).toBeNull();
  });

  it('reads the height v4.9.22 gave a plot in its style, and ignores a nonsense one', () => {
    const base = { 'data-explore': '2d', 'data-params': '[]', 'data-fn': '(x,p)=>x' };
    expect(readExploration({ ...base, 'data-height': '320' })?.height).toBe(320);
    expect(readExploration({ ...base, 'data-height': '5' })?.height).toBeUndefined();
    expect(readExploration({ ...base, 'data-height': 'tall' })?.height).toBeUndefined();
    expect(readExploration(base)?.height).toBeUndefined();
  });
});
