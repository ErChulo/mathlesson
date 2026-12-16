// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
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
    const frame = await waitFor(() => {
      expect(document.querySelector('iframe')).not.toBeNull();
      return document.querySelector('iframe')!;
    });
    // The app's reader cannot run it, so the sandbox does; its failure is shown.
    act(() => void window.dispatchEvent(new MessageEvent('message', { data: { error: 'Failed to fetch' }, source: frame.contentWindow })));
    expect(await screen.findByRole('note')).toHaveTextContent('Chart: Failed to fetch');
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
    ]);
  });

  it.each([
    ["board.create('point', [1, 1]);", true],
    ['<div class="jsx-wrap"><script type="text/jsxgraph">board.create("point", [1, 1]);</script></div>', true],
    // Valid JavaScript the app cannot draw: the sandbox runs it (ADR-0037).
    ['window.location = "x";', true],
    ['board.create(', false],
    ['<div class="jsx-wrap"></div>', false],
  ])('validates board code %s', (code, ok) => expect(validateCode('jsxgraph', code).ok).toBe(ok));
});
