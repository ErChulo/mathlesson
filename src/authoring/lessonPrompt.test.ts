import { gradeExercise } from '../quiz/grade';
import { describe, expect, it } from 'vitest';
import { prepareSection } from '../components/lesson/prepareSection';
import { checkScript, revive, runTable } from '../scripts/native';
import { readExploration } from '../explore/exploration';
import { renderTex } from 'actuarial-symbols/parser';
import { ACTUARIAL_SELECTOR } from '../renderers/actuarial/tags';
import prompt from './lessonPrompt.txt?raw';

describe('lesson generator prompt (AUTH-009)', () => {
  // Lesson JavaScript runs in the page (ADR-0038): the prompt must not hold lessons back.
  it('claims no limit the app no longer has', () => {
    expect(prompt).toContain('Prompt version: v1.12');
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

  // ADR-0039: the notation example is the same markup the Insert bar writes.
  it('shows actuarial notation the library can draw, named for a screen reader', async () => {
    const example = /12\. Actuarial notation[^\n]*\n(<p>[\s\S]*?<\/p>)/.exec(prompt)?.[1] ?? '';
    const body = new DOMParser().parseFromString(`<body>${example}`, 'text/html').body;
    const found = [...body.querySelectorAll(ACTUARIAL_SELECTOR)];
    expect(found.map((element) => element.localName)).toEqual(['act-annuity', 'act-math']);
    for (const element of found) expect(element.getAttribute('aria-label')).toBeTruthy();
    expect(renderTex(found[1].textContent ?? '')).not.toContain('class="err"');
    expect(prompt).toContain('v4.9.22');
  });

  // ADR-0040: the answer example is graded by the same code the app grades with.
  it('shows an exercise whose answer is an actuarial symbol that the grader accepts', () => {
    const example = /13\. Exercise answered in actuarial notation[^\n]*\n(<div class="exercise-widget"[\s\S]*?<\/div>)/.exec(prompt)?.[1] ?? '';
    const [slot] = prepareSection(example, '').slots;
    expect(slot?.kind).toBe('exercise');
    const { exercise } = slot as { exercise: Record<string, unknown> };
    expect(exercise.notation).toBe('ian');
    expect(gradeExercise(['{}_{5}p_{x}'], exercise)).toBe(true);
    expect(gradeExercise(['{}_{4}p_{x}'], exercise)).toBe(false);
  });

  // ADR-0041: the roof example in the prompt is graded by the same code the app uses.
  it('shows a roof and a precedence mark in an answer that the grader accepts', () => {
    const found = /<act-ax x="(\\overanglebracket\{\\firsttop\{x\}y\})" n="n">/.exec(prompt);
    expect(found).not.toBeNull();
    const answer = `<act-ax x="${found![1]}" n="n"></act-ax>`;
    const exercise = { type: 'math', notation: 'ian', answer };
    expect(gradeExercise(['A_{\\overgroup{\\overset{1}{x}y}:\\overline{n|}}'], exercise)).toBe(true);
    expect(gradeExercise(['A_{\\overgroup{xy}:\\overline{n|}}'], exercise)).toBe(false);
  });
});
