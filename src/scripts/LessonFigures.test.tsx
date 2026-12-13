// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { findProblems } from '../authoring/problems';
import { LessonContent } from '../components/lesson/LessonContent';
import { validateCode } from '../editor/codeBlocks';
import type { Lesson } from '../lessons/types';

const show = (content: string, plots?: unknown) =>
  render(<LessonContent content={content} figuresKey="" plots={plots} lessonId="user_1" sectionId="s1" theme="light" layoutKey="k" />);

describe('a lesson chart or board that cannot be drawn', () => {
  it('says why, for a chart', async () => {
    show('<div data-plot="c"></div>', { c: '(L, el) => fetch("https://example.org")' });
    expect(await screen.findByRole('note')).toHaveTextContent('Chart: "fetch" is not available to lesson scripts.');
  });

  it('is reported to the author, and one that can be drawn is not', () => {
    const lesson = {
      title: 'T',
      quiz: [],
      plots: { good: '(L, el) => Plotly.newPlot(el, [{ y: [1] }])', bad: '(L, el) => 1' },
      sections: [
        {
          id: 's1',
          label: 'One',
          content: `<div data-plot="good"></div><div data-plot="bad"></div>
            <div class="jsx-wrap"><script type="text/jsxgraph">board.create('point', [1, 1]);</script></div>
            <div class="jsx-wrap"><script type="text/jsxgraph">board.create('image', []);</script></div>`,
        },
      ],
    };
    expect(findProblems(lesson as unknown as Lesson, '').map((problem) => problem.message)).toEqual([
      'Chart: The chart function draws nothing: it has to call Plotly.newPlot.',
      'Geometry board: A "image" element is not supported in lesson scripts.',
    ]);
  });

  it.each([
    ["board.create('point', [1, 1]);", true],
    ['<div class="jsx-wrap"><script type="text/jsxgraph">board.create("point", [1, 1]);</script></div>', true],
    ['window.location = "x";', false],
    ['<div class="jsx-wrap"></div>', false],
  ])('validates board code %s', (code, ok) => expect(validateCode('jsxgraph', code).ok).toBe(ok));
});
