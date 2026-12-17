// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { findProblems } from '../authoring/problems';
import { LessonContent } from '../components/lesson/LessonContent';
import { validateCode } from '../editor/codeBlocks';
import type { Lesson } from '../lessons/types';

vi.mock('../renderers/plotly/library', () => ({ plotlyLibrary: async () => ((window as unknown as { Plotly: unknown }).Plotly = { purge: () => undefined, Plots: { resize: () => undefined } }) }));

const show = (content: string, plots?: unknown) =>
  render(<LessonContent content={content} figuresKey="" plots={plots} lessonId="user_1" sectionId="s1" theme="light" layoutKey="k" />);

describe('a lesson chart or board', () => {
  it('runs its function in the page, with the element it draws into', async () => {
    const { container } = show('<div data-plot="c"></div>', { c: '(layout, el) => { el.textContent = `drawn ${typeof layout.xaxis} ${typeof window.Plotly}`; }' });
    await waitFor(() => expect(container.textContent).toContain('drawn object object'));
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('says why one fails', async () => {
    show('<div data-plot="c"></div>', { c: '() => { throw new Error("no data"); }' });
    expect(await screen.findByRole('note')).toHaveTextContent('Chart: no data');
  });

  it('is checked for spelling only, without running it', () => {
    const lesson = {
      title: 'T',
      quiz: [],
      plots: { good: '(L, el) => Plotly.newPlot(el, [])', bad: '(L, el) => {' },
      sections: [
        {
          id: 's1',
          label: 'One',
          content: `<div data-plot="good"></div><div data-plot="bad"></div>
            <div class="jsx-wrap"><script type="text/jsxgraph">board.create('image', []);</script></div>`,
        },
      ],
    };
    const messages = findProblems(lesson as unknown as Lesson, '').map((problem) => problem.message);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatch(/^Chart: /);
  });

  // v4.9.22's rule: board code names `board`.
  it.each([
    ["board.create('point', [1, 1]);", true],
    ['<div class="jsx-wrap"><script type="text/jsxgraph">board.create("point", [1, 1]);</script></div>', true],
    ['window.location = "x";', false],
    ['<div class="jsx-wrap"></div>', false],
  ])('validates board code %s', (code, ok) => expect(validateCode('jsxgraph', code).ok).toBe(ok));
});
