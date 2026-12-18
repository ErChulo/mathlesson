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

  // v4.9.22's "σ Stats Block": a descriptive-statistics block of 1, 2, 3, 5, 8, 13, 21, ready to edit.
  it('has the Statistics block insert of v4.9.22, which the app reads back as a summary of 1 to 21', () => {
    const snippet = snippets.find((one) => one.label === 'Statistics block');
    expect(snippet).toBeDefined();
    const [slot] = slotsOf(snippet!.html);
    expect(slot?.kind).toBe('statistics');
    const config = JSON.parse((slot as { config: string }).config);
    expect(config).toMatchObject({ op: 'summary', data: '1, 2, 3, 5, 8, 13, 21' });
  });

  it('writes an exercise whose answer is an actuarial symbol, graded as one (A3, ADR-0040)', () => {
    const answer = '<act-px x="x" t="5" role="img" aria-label="Survival"></act-px>';
    const [slot] = slotsOf(exerciseHtml({ type: 'math', prompt: 'Write it', answer, hint: '', notation: 'ian' }));

    expect(slot).toEqual({ kind: 'exercise', exercise: { type: 'math', notation: 'ian', answer, hint: '' } });
  });

  it('writes the axis labels, the y range of a surface and the height the old form had', () => {
    const base = { title: 'T', fn: '(x,p)=>x', params: '', xmin: -3, xmax: 3 };
    const two = explorationHtml({ ...base, kind: '2d', xlabel: 't', ylabel: 'v', height: 320 });
    expect(two).toContain('data-xlabel="t" data-ylabel="v"');
    expect(two).toContain('style="height:320px;"');
    const [slot] = slotsOf(two);
    const read = readExploration((slot as { attributes: Record<string, string> }).attributes);
    expect([read?.xlabel, read?.ylabel, read?.height]).toEqual(['t', 'v', 320]);

    const three = explorationHtml({ ...base, kind: '3d', fn: '(x,y,p)=>x*y', ymin: -1, ymax: 2 });
    expect(three).toContain('data-xrange="[-3,3]" data-yrange="[-1,2]"');
    expect(three).not.toContain('data-xlabel');
  });

  it('writes the old defaults when the form leaves them out: labels x and y, height 260', () => {
    const html = explorationHtml({ title: 'T', fn: '(x,p)=>x', params: '', xmin: -5, xmax: 5, kind: '2d' });
    expect(html).toContain('data-xlabel="x" data-ylabel="y"');
    expect(html).toContain('style="height:260px;"');
  });

  it('writes a statistics block whose configuration survives', () => {
    const config = { op: 'summary' as const, dist: 'normal' as const, params: { note: "it's" }, data: '1,2\n3' };
    const [slot] = slotsOf(statisticsBlockHtml(config));

    expect(JSON.parse((slot as { config: string }).config)).toEqual(config);
  });
});
