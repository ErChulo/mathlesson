// Gate A1 (ADR-0039): the author's IAN components in lesson HTML. The library is loaded only by a
// section that uses one, and the other renderers leave its text alone.
import { render, waitFor } from '@testing-library/react';
import { TAGS } from 'actuarial-symbols/define';
import { describe, expect, it } from 'vitest';
import { ACTUARIAL_SELECTOR, loadActuarial } from '../../renderers/actuarial/load';
import { ACTUARIAL_TAGS } from '../../renderers/actuarial/tags';
import { IGNORED_ACTUARIAL_TAGS, typesetMath } from '../../renderers/katex/katexRuntime';
import type { Lesson } from '../../lessons/types';
import { preparePrint } from '../print/preparePrint';
import { LessonContent } from './LessonContent';

const show = (content: string) =>
  render(<LessonContent content={content} figuresKey="none" lessonId="ian" sectionId="s1" theme="light" layoutKey="standard" />);

describe('IAN components in a lesson (A1)', () => {
  // First: the library is shared by the whole file once it has loaded.
  it('does not load the library for a section that has no IAN component', async () => {
    const { container } = show('<p>Plain $x$ text</p>');
    await waitFor(() => expect(container.querySelector('p')).toBeInTheDocument());
    expect(loadActuarial.now()).toBeUndefined();
    expect(customElements.get('act-ax')).toBeUndefined();
  });

  it('names every tag the library defines in its selector', () => {
    expect(ACTUARIAL_SELECTOR.split(',').sort()).toEqual(TAGS.map((tag) => `act-${tag}`).sort());
  });

  it('loads the library and draws the symbol for a section that has one', async () => {
    const { container } = show('<p>The annuity <act-annuity x="x" n="n" due></act-annuity> is paid.</p>');
    await waitFor(() => expect(customElements.get('act-annuity')).toBeDefined());
    const symbol = container.querySelector('act-annuity') as HTMLElement;
    await waitFor(() => expect(symbol.shadowRoot?.innerHTML ?? '').not.toBe(''));
  });

  it('keeps the author’s markup as written', () => {
    const html = '<act-math>\\Ax{\\termxn} + \\Ax{\\pureendowxn}</act-math>';
    const { container } = show(`<p>${html}</p>`);
    expect(container.querySelector('p')?.innerHTML).toBe(html);
  });

  it('is ready before the Print menu: printing prepares the library too', async () => {
    const lesson = { id: 'l', title: 'L', sections: [{ id: 's', label: 'S', content: '<act-px x="x"></act-px>' }] } as unknown as Lesson;
    await preparePrint(lesson, 'none');
    expect(loadActuarial.now()).toBeDefined();
  });
});

describe('math delimiters beside IAN components (A1)', () => {
  it('ignores the same tags the lesson loader looks for', () => {
    expect(IGNORED_ACTUARIAL_TAGS).toEqual(ACTUARIAL_TAGS);
  });

  it('typesets $…$ outside an <act-math> and leaves its macro text alone', () => {
    const host = document.createElement('div');
    host.innerHTML = '<p>See $y$ and <act-math>\\Ax{\\termxn} costs $5 and $6</act-math></p>';
    typesetMath(host);
    expect(host.querySelector('act-math')?.textContent).toBe('\\Ax{\\termxn} costs $5 and $6');
    expect(host.querySelector('act-math .katex')).toBeNull();
    expect(host.querySelectorAll('.katex').length).toBe(1);
  });
});
