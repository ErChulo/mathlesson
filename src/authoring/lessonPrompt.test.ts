import { describe, expect, it } from 'vitest';
import { prepareSection } from '../components/lesson/prepareSection';
import { checkScript, revive, runTable } from '../scripts/native';
import { readExploration } from '../explore/exploration';
import prompt from './lessonPrompt.txt?raw';

describe('lesson generator prompt (AUTH-009)', () => {
  // Lesson JavaScript runs in the page (ADR-0038): the prompt must not hold lessons back.
  it('claims no limit the app no longer has', () => {
    expect(prompt).toContain('Prompt version: v1.9');
    expect(prompt).not.toMatch(/runs no lesson JavaScript|never runs|read, not run|does not run it|only this subset|scatter, bar and pie only|one arithmetic expression|no event handler/i);
    expect(prompt).toContain('- `plots` may be `{}` unless you define Plotly registry functions.');
  });

  it('shows a chart function the app can read', () => {
    const example = /"plots": (\{\n[\s\S]*?\n\})/.exec(prompt)?.[1] ?? '';
    const [source] = Object.values(JSON.parse(example) as Record<string, string>);

    const drawn: { y: number[] }[] = [];
    Object.assign(window, { Plotly: { newPlot: (_: unknown, data: { y: number[] }[]) => drawn.push(...data) } });
    revive(source)({}, document.createElement('div'));
    expect(drawn[0].y).toEqual([0, 1, 4, 9]);
  });

  it('shows a board the app can draw', () => {
    const example = /<div class="jsx-wrap"[\s\S]*?<\/div>/.exec(prompt)?.[0] ?? '';
    const [slot] = prepareSection(example, '').slots;

    expect(slot?.kind).toBe('board');
    expect(() => checkScript((slot as { code: string }).code, 'board')).not.toThrow();
  });

  it('shows an Arquero table the app can compute', async () => {
    const example = /<div class="aq-wrap"[\s\S]*?<\/div>/.exec(prompt)?.[0] ?? '';
    const [slot] = prepareSection(example, '').slots;

    expect(slot?.kind).toBe('arquero');
    expect(await runTable((slot as { code: string }).code, false)).toContain('<td>12.00</td>');
  });

  it('shows an exploration the app can draw', () => {
    const example = /<div class="explore-widget"[\s\S]*?<\/div>/.exec(prompt)?.[0] ?? '';
    const [slot] = prepareSection(example, '').slots;

    expect(slot?.kind).toBe('explore');
    expect(readExploration((slot as { attributes: Record<string, string> }).attributes)).not.toBeNull();
  });
});
