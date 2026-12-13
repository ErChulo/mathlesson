import { describe, expect, it } from 'vitest';
import { prepareSection } from '../components/lesson/prepareSection';
import { runTableScript } from '../arquero/run';
import { readExploration } from '../explore/exploration';
import prompt from './lessonPrompt.txt?raw';

describe('lesson generator prompt (AUTH-009)', () => {
  it('asks for nothing this app does not run', () => {
    expect(prompt).not.toMatch(/registry functions|<script(?! type="text\/arquero")/i);
    expect(prompt).toContain('Prompt version: v1.7');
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
