import { describe, expect, it } from 'vitest';
import { prepareSection } from '../components/lesson/prepareSection';
import { checkBoardScript } from '../scripts/board';
import { runPlotFunction } from '../scripts/plot';
import { runTableScript } from '../scripts/run';
import { readExploration } from '../explore/exploration';
import prompt from './lessonPrompt.txt?raw';

describe('lesson generator prompt (AUTH-009)', () => {
  it('asks for no script but the ones the app reads', () => {
    expect(prompt).not.toMatch(/<script(?! type="text\/(arquero|jsxgraph)")/i);
    expect(prompt).toContain('Prompt version: v1.8');
  });

  it('shows a chart function the app can read', () => {
    const example = /"plots": (\{[\s\S]*?\n\})/.exec(prompt)?.[1] ?? '';
    const [source] = Object.values(JSON.parse(example) as Record<string, string>);

    expect(runPlotFunction(source).data[0].y).toEqual([0, 1, 4, 9]);
  });

  it('shows a board the app can draw', () => {
    const example = /<div class="jsx-wrap"[\s\S]*?<\/div>/.exec(prompt)?.[0] ?? '';
    const [slot] = prepareSection(example, '').slots;

    expect(slot?.kind).toBe('board');
    expect(() => checkBoardScript((slot as { code: string }).code)).not.toThrow();
  });

  it('shows an Arquero table the app can compute', () => {
    const example = /<div class="aq-wrap"[\s\S]*?<\/div>/.exec(prompt)?.[0] ?? '';
    const [slot] = prepareSection(example, '').slots;

    expect(slot?.kind).toBe('arquero');
    expect(runTableScript((slot as { code: string }).code)).toContain('<td>12.00</td>');
  });

  it('shows an exploration the app can draw', () => {
    const example = /<div class="explore-widget"[\s\S]*?<\/div>/.exec(prompt)?.[0] ?? '';
    const [slot] = prepareSection(example, '').slots;

    expect(slot?.kind).toBe('explore');
    expect(readExploration((slot as { attributes: Record<string, string> }).attributes)).not.toBeNull();
  });
});
