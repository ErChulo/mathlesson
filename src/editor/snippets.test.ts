import { describe, expect, it } from 'vitest';
import { prepareSection } from '../components/lesson/prepareSection';
import { readExploration } from '../explore/exploration';
import { exerciseHtml, explorationHtml, snippets, statisticsBlockHtml } from './snippets';

const slotsOf = (html: string) => prepareSection(html, '').slots;

describe('insert snippets', () => {
  it.each(snippets)('$label renders without anything unsupported', ({ html }) => {
    expect(slotsOf(html).filter((slot) => slot.kind === 'unsupported')).toEqual([]);
    expect(prepareSection(html, '').fragment.childNodes.length).toBeGreaterThan(0);
  });

  it('writes an exploration that the app can draw, with its text escaped', () => {
    const html = explorationHtml({
      kind: '2d',
      title: `Waves "of" <x> & 'y'`,
      fn: '(x,p) => p.a * Math.sin(x)',
      params: 'a, Amplitude, 0, 3, 0.1, 1',
      xmin: -5,
      xmax: 5,
    });
    const [slot] = slotsOf(html);

    expect(slot.kind).toBe('explore');
    const read = readExploration((slot as { attributes: Record<string, string> }).attributes);
    expect(read?.title).toBe(`Waves "of" <x> & 'y'`);
    expect(read?.evaluate!(Math.PI / 2, 0, { a: 2 })).toBeCloseTo(2);
  });

  it('refuses what is not a function, and takes one to run', () => {
    expect(() => explorationHtml({ kind: '2d', title: 't', fn: '(x,p) => (', params: '', xmin: -1, xmax: 1 })).toThrow(/function/);
    expect(explorationHtml({ kind: '2d', title: 't', fn: '(x,p) => Math.pow(x, 2)', params: '', xmin: -1, xmax: 1 })).toContain('Math.pow');
    expect(() => explorationHtml({ kind: '2d', title: 't', fn: '(x,p) => x', params: 'a, b', xmin: -1, xmax: 1 })).toThrow(/parameter/);
  });

  it('writes an exercise the app can grade', () => {
    const [slot] = slotsOf(exerciseHtml({ type: 'math', prompt: 'Double \\(x\\) "now"', answer: '2x', hint: 'add' }));

    expect(slot).toEqual({ kind: 'exercise', exercise: { type: 'math', answer: '2x', hint: 'add' } });
  });

  it('writes an exercise whose answer is an actuarial symbol, graded as one (A3, ADR-0040)', () => {
    const answer = '<act-px x="x" t="5" role="img" aria-label="Survival"></act-px>';
    const [slot] = slotsOf(exerciseHtml({ type: 'math', prompt: 'Write it', answer, hint: '', notation: 'ian' }));

    expect(slot).toEqual({ kind: 'exercise', exercise: { type: 'math', notation: 'ian', answer, hint: '' } });
  });

  it('writes a statistics block whose configuration survives', () => {
    const config = { op: 'summary' as const, dist: 'normal' as const, params: { note: "it's" }, data: '1,2\n3' };
    const [slot] = slotsOf(statisticsBlockHtml(config));

    expect(JSON.parse((slot as { config: string }).config)).toEqual(config);
  });
});
